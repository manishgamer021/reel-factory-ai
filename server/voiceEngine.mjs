import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

// Maps unified voice IDs to edge-tts, gTTS (lang + tld), and espeak-ng fallback params
const VOICE_MAP = {
  'hi-IN-MadhurNeural': { label: 'Hindi Natural (Male)', edge: 'hi-IN-MadhurNeural', gtts: { lang: 'hi', tld: 'co.in' }, espeak: 'hi' },
  'hi-IN-SwaraNeural': { label: 'Hindi Natural (Female)', edge: 'hi-IN-SwaraNeural', gtts: { lang: 'hi', tld: 'co.in' }, espeak: 'hi+f3' },
  'en-IN-PrabhatNeural': { label: 'Indian English (Male)', edge: 'en-IN-PrabhatNeural', gtts: { lang: 'en', tld: 'co.in' }, espeak: 'en-in' },
  'en-IN-NeerjaNeural': { label: 'Indian English (Female)', edge: 'en-IN-NeerjaNeural', gtts: { lang: 'en', tld: 'co.in' }, espeak: 'en-in+f3' },
  'en-US-AndrewNeural': { label: 'US Studio (Male)', edge: 'en-US-AndrewNeural', gtts: { lang: 'en', tld: 'com' }, espeak: 'en-us+m3' },
  'en-US-AriaNeural': { label: 'US Studio (Female)', edge: 'en-US-AriaNeural', gtts: { lang: 'en', tld: 'com' }, espeak: 'en-us+f3' },
  'en-GB-RyanNeural': { label: 'British Editorial (Male)', edge: 'en-GB-RyanNeural', gtts: { lang: 'en', tld: 'co.uk' }, espeak: 'en-gb' },
  'en-us': { label: 'US English (Clear)', edge: 'en-US-AndrewNeural', gtts: { lang: 'en', tld: 'com' }, espeak: 'en-us' },
  'en-gb': { label: 'British English (Editorial)', edge: 'en-GB-RyanNeural', gtts: { lang: 'en', tld: 'co.uk' }, espeak: 'en-gb' },
  'en-in': { label: 'Indian English (Neutral)', edge: 'en-IN-PrabhatNeural', gtts: { lang: 'en', tld: 'co.in' }, espeak: 'en-in' },
  'en-us+m3': { label: 'Deep Narrator (Male)', edge: 'en-US-AndrewNeural', gtts: { lang: 'en', tld: 'com' }, espeak: 'en-us+m3' },
  'en-us+f3': { label: 'Bright Narrator (Female)', edge: 'en-US-AriaNeural', gtts: { lang: 'en', tld: 'com' }, espeak: 'en-us+f3' },
};

function hasDevanagari(text) {
  return /[\u0900-\u097F]/.test(text);
}

async function commandExists(cmd, args = ['--version']) {
  try {
    await execFileAsync(cmd, args, { timeout: 5000 });
    return true;
  } catch {
    return false;
  }
}

export async function checkTtsAvailable() {
  const [espeakOk, edgeOk, gttsOk] = await Promise.all([
    commandExists('espeak-ng', ['--version']),
    commandExists('edge-tts', ['--version']),
    commandExists('python3', ['-c', 'import gtts']),
  ]);

  const engines = [];
  if (gttsOk) engines.push('gTTS');
  if (edgeOk) engines.push('edge-tts');
  if (espeakOk) engines.push('espeak-ng');

  return {
    available: engines.length > 0,
    engine: engines.length > 0 ? engines.join(' + ') : 'browser Web Speech API fallback',
    gtts: gttsOk,
    edgeTts: edgeOk,
    espeak: espeakOk,
  };
}

async function runEdgeTts(text, outMp3, edgeVoice, speedPct) {
  const rateStr = `${speedPct >= 0 ? '+' : ''}${speedPct}%`;
  await execFileAsync(
    'edge-tts',
    ['--voice', edgeVoice, `--rate=${rateStr}`, '--text', text, '--write-media', outMp3],
    { timeout: 22000 }
  );
  const st = await fs.stat(outMp3);
  if (st.size < 1024) throw new Error('edge-tts returned empty audio');
}

async function runGtts(text, outMp3, lang, tld, slow = false) {
  const py = [
    'import sys',
    'from gtts import gTTS',
    'text = sys.argv[1]',
    'out = sys.argv[2]',
    'lang = sys.argv[3]',
    'tld = sys.argv[4]',
    'slow = sys.argv[5] == "1"',
    'gTTS(text=text, lang=lang, tld=tld, slow=slow).save(out)',
  ].join('; ');
  await execFileAsync('python3', ['-c', py, text, outMp3, lang, tld, slow ? '1' : '0'], {
    timeout: 25000,
  });
  const st = await fs.stat(outMp3);
  if (st.size < 1024) throw new Error('gTTS returned empty audio');
}

async function convertToCleanWav(inputPath, outWav) {
  await execFileAsync('ffmpeg', [
    '-y',
    '-i', inputPath,
    '-ar', '44100',
    '-ac', '2',
    '-c:a', 'pcm_s16le',
    outWav,
  ], { timeout: 30000 });
}

export async function synthesizeVoiceover({
  text,
  outDir,
  fileBase,
  voice = 'en-IN-PrabhatNeural',
  speed = 158,
  pitch = 46,
  preferredEngine = 'auto', // 'auto' | 'gtts' | 'edge' | 'espeak'
}) {
  const cleanText = String(text || '').trim().slice(0, 3000);
  if (!cleanText) {
    throw new Error('Narration text is empty.');
  }
  await fs.mkdir(outDir, { recursive: true });
  const wavPath = path.join(outDir, `${fileBase}.wav`);
  const mp3Tmp = path.join(outDir, `${fileBase}_raw.mp3`);

  const profile = VOICE_MAP[voice] || VOICE_MAP['en-IN-PrabhatNeural'];
  const autoHindi = hasDevanagari(cleanText);
  const gttsLang = autoHindi ? 'hi' : profile.gtts.lang;
  const gttsTld = autoHindi ? 'co.in' : profile.gtts.tld;
  const edgeVoice = autoHindi && !profile.edge.startsWith('hi-') ? 'hi-IN-MadhurNeural' : profile.edge;
  const safeSpeed = Math.max(90, Math.min(260, Number(speed) || 158));
  const safePitch = Math.max(10, Math.min(90, Number(pitch) || 46));
  const ratePct = Math.max(-25, Math.min(35, Math.round(((safeSpeed - 158) / 158) * 60)));

  const order =
    preferredEngine === 'espeak'
      ? ['espeak']
      : preferredEngine === 'edge'
        ? ['edge', 'gtts', 'espeak']
        : preferredEngine === 'gtts'
          ? ['gtts', 'edge', 'espeak']
          : ['gtts', 'edge', 'espeak']; // gTTS first: verified reliable on cloud/Render IPs!

  let lastErr = null;
  for (const engine of order) {
    try {
      if (engine === 'gtts') {
        await runGtts(cleanText, mp3Tmp, gttsLang, gttsTld, safeSpeed < 125);
        await convertToCleanWav(mp3Tmp, wavPath);
        await fs.rm(mp3Tmp, { force: true }).catch(() => {});
        const stats = await fs.stat(wavPath);
        return {
          wavPath,
          fileName: `${fileBase}.wav`,
          sizeBytes: stats.size,
          engine: `gTTS (${gttsLang}-${gttsTld})`,
        };
      }
      if (engine === 'edge') {
        await runEdgeTts(cleanText, mp3Tmp, edgeVoice, ratePct);
        await convertToCleanWav(mp3Tmp, wavPath);
        await fs.rm(mp3Tmp, { force: true }).catch(() => {});
        const stats = await fs.stat(wavPath);
        return {
          wavPath,
          fileName: `${fileBase}.wav`,
          sizeBytes: stats.size,
          engine: `edge-tts (${edgeVoice})`,
        };
      }
      if (engine === 'espeak') {
        const espeakVoice = autoHindi ? 'hi' : profile.espeak;
        await execFileAsync('espeak-ng', [
          '-v', espeakVoice,
          '-a', '180',
          '-s', String(safeSpeed),
          '-p', String(safePitch),
          '-w', wavPath,
          cleanText,
        ]);
        const stats = await fs.stat(wavPath);
        return {
          wavPath,
          fileName: `${fileBase}.wav`,
          sizeBytes: stats.size,
          engine: `espeak-ng (${espeakVoice})`,
        };
      }
    } catch (err) {
      lastErr = err;
      await fs.rm(mp3Tmp, { force: true }).catch(() => {});
      console.warn(`[TTS] ${engine} failed, trying next free engine:`, err.message);
    }
  }
  throw lastErr || new Error('All TTS engines failed.');
}

export async function saveUploadedVoice({ base64Data, originalName = 'upload.mp3', outDir, fileBase }) {
  const cleaned = String(base64Data || '').replace(/^data:[^;]+;base64,/, '');
  const buf = Buffer.from(cleaned, 'base64');
  if (buf.length < 512) throw new Error('Uploaded audio file appears empty.');
  if (buf.length > 10 * 1024 * 1024) throw new Error('Audio file exceeds 10 MB limit.');

  await fs.mkdir(outDir, { recursive: true });
  const extMatch = String(originalName).toLowerCase().match(/\.(mp3|wav|m4a|ogg|webm|aac)$/);
  const ext = extMatch ? extMatch[1] : 'mp3';
  const rawPath = path.join(outDir, `${fileBase}_up.${ext}`);
  const wavPath = path.join(outDir, `${fileBase}.wav`);
  await fs.writeFile(rawPath, buf);
  try {
    await convertToCleanWav(rawPath, wavPath);
  } finally {
    await fs.rm(rawPath, { force: true }).catch(() => {});
  }
  const stats = await fs.stat(wavPath);
  return {
    wavPath,
    fileName: `${fileBase}.wav`,
    sizeBytes: stats.size,
    engine: 'uploaded-audio',
  };
}
