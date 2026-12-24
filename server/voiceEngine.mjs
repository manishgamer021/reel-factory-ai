import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

// Maps unified voice IDs to Gemini 3.8 Flash TTS, edge-tts neural, gTTS, and espeak-ng
const VOICE_MAP = {
  'hi-IN-MadhurNeural': { label: 'Hindi Natural (Male)', gemini: 'Charon', style: 'warm, confident, natural Hindi Reel narrator with crisp pacing', edge: 'hi-IN-MadhurNeural', gtts: { lang: 'hi', tld: 'co.in' }, espeak: 'hi' },
  'hi-IN-SwaraNeural': { label: 'Hindi Natural (Female)', gemini: 'Aoede', style: 'warm, expressive, natural Hindi storyteller', edge: 'hi-IN-SwaraNeural', gtts: { lang: 'hi', tld: 'co.in' }, espeak: 'hi+f3' },
  'en-IN-PrabhatNeural': { label: 'Indian English (Male)', gemini: 'Puck', style: 'sharp, friendly, natural Indian English Reel narrator', edge: 'en-IN-PrabhatNeural', gtts: { lang: 'en', tld: 'co.in' }, espeak: 'en-in' },
  'en-IN-NeerjaNeural': { label: 'Indian English (Female)', gemini: 'Kore', style: 'clear, polished, engaging Indian English creator voice', edge: 'en-IN-NeerjaNeural', gtts: { lang: 'en', tld: 'co.in' }, espeak: 'en-in+f3' },
  'en-US-AndrewNeural': { label: 'US Studio (Male)', gemini: 'Charon', style: 'confident, cinematic, smooth documentary narrator', edge: 'en-US-AndrewNeural', gtts: { lang: 'en', tld: 'com' }, espeak: 'en-us+m3' },
  'en-US-AriaNeural': { label: 'US Studio (Female)', gemini: 'Zephyr', style: 'energetic, crisp, modern creator voice', edge: 'en-US-AriaNeural', gtts: { lang: 'en', tld: 'com' }, espeak: 'en-us+f3' },
  'en-GB-RyanNeural': { label: 'British Editorial (Male)', gemini: 'Charon', style: 'calm, refined, understated luxury editorial voice', edge: 'en-GB-RyanNeural', gtts: { lang: 'en', tld: 'co.uk' }, espeak: 'en-gb' },
  'en-us': { label: 'US English (Clear)', gemini: 'Charon', style: 'clear, natural social media narrator', edge: 'en-US-AndrewNeural', gtts: { lang: 'en', tld: 'com' }, espeak: 'en-us' },
  'en-gb': { label: 'British English (Editorial)', gemini: 'Charon', style: 'refined British editorial narrator', edge: 'en-GB-RyanNeural', gtts: { lang: 'en', tld: 'co.uk' }, espeak: 'en-gb' },
  'en-in': { label: 'Indian English (Neutral)', gemini: 'Puck', style: 'natural Indian English narrator', edge: 'en-IN-PrabhatNeural', gtts: { lang: 'en', tld: 'co.in' }, espeak: 'en-in' },
  'en-us+m3': { label: 'Deep Narrator (Male)', gemini: 'Charon', style: 'deep, resonant, inspiring male narrator', edge: 'en-US-AndrewNeural', gtts: { lang: 'en', tld: 'com' }, espeak: 'en-us+m3' },
  'en-us+f3': { label: 'Bright Narrator (Female)', gemini: 'Kore', style: 'warm, upbeat, clear female narrator', edge: 'en-US-AriaNeural', gtts: { lang: 'en', tld: 'com' }, espeak: 'en-us+f3' },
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
  const geminiTts = Boolean(process.env.GEMINI_API_KEY);
  const [espeakOk, edgeOk, gttsOk] = await Promise.all([
    commandExists('espeak-ng', ['--version']),
    commandExists('edge-tts', ['--version']),
    commandExists('python3', ['-c', 'import gtts']),
  ]);

  const engines = [];
  if (geminiTts) engines.push('Gemini 3.8 TTS');
  if (edgeOk) engines.push('edge-tts');
  if (gttsOk) engines.push('gTTS');
  if (espeakOk) engines.push('espeak-ng');

  return {
    available: engines.length > 0,
    engine: engines.length > 0 ? engines.join(' → ') : 'browser Web Speech API fallback',
    geminiTts,
    edgeTts: edgeOk,
    gtts: gttsOk,
    espeak: espeakOk,
  };
}

/**
 * Official Google Gemini 3.8 Flash TTS via Interactions REST API (v1beta).
 * Returns natural, expressive, human-like Hindi & English studio audio!
 */
async function runGeminiTts(text, outRawPath, geminiVoice, style) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY not configured');
  const model = process.env.GEMINI_TTS_MODEL || 'gemini-3.8-flash-tts';

  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
    method: 'POST',
    headers: {
      'x-goog-api-key': apiKey,
      'Content-Type': 'application/json',
    },
    signal: AbortSignal.timeout(45000),
    body: JSON.stringify({
      model,
      input: [
        {
          type: 'user_input',
          content: [
            {
              type: 'text',
              text,
              annotations: [
                {
                  type: 'speech_metadata',
                  style: style || 'warm, confident, natural social-media Reel narrator',
                },
              ],
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [{ voice: geminiVoice || 'Charon' }],
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini TTS HTTP ${res.status}: ${errText.slice(0, 140)}`);
  }

  const data = await res.json();
  const audioBlocks = (Array.isArray(data?.steps) ? data.steps : [])
    .filter((s) => s.type === 'model_output')
    .flatMap((s) => (Array.isArray(s.content) ? s.content : []))
    .filter((c) => c.type === 'audio' && c.data);
  const lastAudio = audioBlocks[audioBlocks.length - 1];
  if (!lastAudio?.data) throw new Error('Gemini TTS returned no audio data');

  const buf = Buffer.from(lastAudio.data, 'base64');
  if (buf.length < 1024) throw new Error('Gemini TTS returned empty audio buffer');
  await fs.writeFile(outRawPath, buf);
}

async function runEdgeTtsWithRetry(text, outMp3, edgeVoice, speedPct) {
  const rateStr = `${speedPct >= 0 ? '+' : ''}${speedPct}%`;
  let lastErr = null;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      await execFileAsync(
        'edge-tts',
        ['--voice', edgeVoice, `--rate=${rateStr}`, '--text', text, '--write-media', outMp3],
        { timeout: 22000 }
      );
      const st = await fs.stat(outMp3);
      if (st.size < 1024) throw new Error('edge-tts returned empty audio');
      return;
    } catch (err) {
      lastErr = err;
      await fs.rm(outMp3, { force: true }).catch(() => {});
      if (attempt < 2) await new Promise((r) => setTimeout(r, 700));
    }
  }
  throw lastErr || new Error('edge-tts failed');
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
  preferredEngine = 'auto', // 'auto' | 'gemini' | 'edge' | 'gtts' | 'espeak'
}) {
  const cleanText = String(text || '').trim().slice(0, 3000);
  if (!cleanText) {
    throw new Error('Narration text is empty.');
  }
  await fs.mkdir(outDir, { recursive: true });
  const wavPath = path.join(outDir, `${fileBase}.wav`);
  const tmpRaw = path.join(outDir, `${fileBase}_raw.mp3`);
  const tmpGemWav = path.join(outDir, `${fileBase}_gem.wav`);

  const profile = VOICE_MAP[voice] || VOICE_MAP['en-IN-PrabhatNeural'];
  const autoHindi = hasDevanagari(cleanText);
  const gttsLang = autoHindi ? 'hi' : profile.gtts.lang;
  const gttsTld = autoHindi ? 'co.in' : profile.gtts.tld;
  const edgeVoice = autoHindi && !profile.edge.startsWith('hi-') ? 'hi-IN-MadhurNeural' : profile.edge;
  const safeSpeed = Math.max(90, Math.min(260, Number(speed) || 158));
  const safePitch = Math.max(10, Math.min(90, Number(pitch) || 46));
  const ratePct = Math.max(-25, Math.min(35, Math.round(((safeSpeed - 158) / 158) * 60)));

  // Priority order: Gemini 3.8 Studio Human Voice -> edge-tts Neural -> gTTS -> espeak-ng
  const order =
    preferredEngine === 'espeak'
      ? ['espeak']
      : preferredEngine === 'gtts'
        ? ['gtts', 'espeak']
        : preferredEngine === 'edge'
          ? ['edge', 'gemini', 'gtts', 'espeak']
          : ['gemini', 'edge', 'gtts', 'espeak'];

  let lastErr = null;
  for (const engine of order) {
    try {
      if (engine === 'gemini') {
        if (!process.env.GEMINI_API_KEY) continue;
        const style = autoHindi
          ? 'warm, natural, expressive Hindi Reel narrator, clear studio microphone, no robotic tone'
          : profile.style;
        await runGeminiTts(cleanText, tmpGemWav, profile.gemini, style);
        await convertToCleanWav(tmpGemWav, wavPath);
        await fs.rm(tmpGemWav, { force: true }).catch(() => {});
        const stats = await fs.stat(wavPath);
        return {
          wavPath,
          fileName: `${fileBase}.wav`,
          sizeBytes: stats.size,
          engine: `Gemini 3.8 TTS (${profile.gemini})`,
        };
      }
      if (engine === 'edge') {
        await runEdgeTtsWithRetry(cleanText, tmpRaw, edgeVoice, ratePct);
        await convertToCleanWav(tmpRaw, wavPath);
        await fs.rm(tmpRaw, { force: true }).catch(() => {});
        const stats = await fs.stat(wavPath);
        return {
          wavPath,
          fileName: `${fileBase}.wav`,
          sizeBytes: stats.size,
          engine: `edge-tts Neural (${edgeVoice})`,
        };
      }
      if (engine === 'gtts') {
        await runGtts(cleanText, tmpRaw, gttsLang, gttsTld, safeSpeed < 125);
        await convertToCleanWav(tmpRaw, wavPath);
        await fs.rm(tmpRaw, { force: true }).catch(() => {});
        const stats = await fs.stat(wavPath);
        return {
          wavPath,
          fileName: `${fileBase}.wav`,
          sizeBytes: stats.size,
          engine: `gTTS (${gttsLang}-${gttsTld})`,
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
      await fs.rm(tmpRaw, { force: true }).catch(() => {});
      await fs.rm(tmpGemWav, { force: true }).catch(() => {});
      console.warn(`[TTS] ${engine} failed, trying next engine:`, err.message);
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
