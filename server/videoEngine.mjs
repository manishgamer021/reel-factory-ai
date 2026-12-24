import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { synthesizeVoiceover } from './voiceEngine.mjs';

const execFileAsync = promisify(execFile);

const SANS_FONTS = [
  '/usr/share/fonts/truetype/lato/Lato-Heavy.ttf',
  '/usr/share/fonts/truetype/lato/Lato-Bold.ttf',
  '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
];

const SERIF_FONTS = [
  '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf',
  '/usr/share/fonts/truetype/lato/Lato-Bold.ttf',
  '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
];

const LABEL_FONTS = [
  '/usr/share/fonts/truetype/lato/Lato-Bold.ttf',
  '/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf',
  '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
];

const DEVANAGARI_FONTS = [
  '/usr/share/fonts/truetype/lohit-devanagari/Lohit-Devanagari.ttf',
];

async function findFirstExisting(list) {
  for (const candidate of list) {
    try {
      await fs.access(candidate);
      return candidate;
    } catch {
      // continue
    }
  }
  return null;
}

function hasDevanagari(text) {
  return /[\u0900-\u097F]/.test(String(text || ''));
}

export async function checkFfmpegAvailable() {
  try {
    const { stdout } = await execFileAsync('ffmpeg', ['-version']);
    return { available: true, version: stdout.split('\n')[0] || 'ffmpeg' };
  } catch {
    return { available: false, version: null };
  }
}

function wrapText(text, maxChars = 22) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (`${current} ${word}`.length <= maxChars) {
      current = `${current} ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 6).join('\n');
}

function formatSrtTime(sec) {
  const totalMs = Math.max(0, Math.round(sec * 1000));
  const ms = totalMs % 1000;
  const s = Math.floor(totalMs / 1000) % 60;
  const m = Math.floor(totalMs / 60000) % 60;
  const h = Math.floor(totalMs / 3600000);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

export function buildSrt(scenes = []) {
  let cursor = 0;
  return scenes
    .map((scene, idx) => {
      const dur = Math.max(2, Number(scene.durationSec) || 5);
      const start = formatSrtTime(cursor);
      const end = formatSrtTime(cursor + dur - 0.1);
      cursor += dur;
      const line = String(scene.captionText || scene.narration || '').trim();
      return `${idx + 1}\n${start} --> ${end}\n${line}\n`;
    })
    .join('\n');
}

function hexToFfmpegColor(hex, fallback = '0x0f172a') {
  const clean = String(hex || '').replace('#', '');
  if (/^[0-9a-fA-F]{6}$/.test(clean)) return `0x${clean}`;
  return fallback;
}

function hexToAssColor(hex, fallback = '&H00FFFFFF') {
  const clean = String(hex || '').replace('#', '');
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    const r = clean.slice(0, 2);
    const g = clean.slice(2, 4);
    const b = clean.slice(4, 6);
    return `&H00${b}${g}${r}`.toUpperCase();
  }
  return fallback;
}

function formatAssTime(sec) {
  const cs = Math.max(0, Math.round(sec * 100));
  const c = cs % 100;
  const s = Math.floor(cs / 100) % 60;
  const m = Math.floor(cs / 6000) % 60;
  const h = Math.floor(cs / 360000);
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(c).padStart(2, '0')}`;
}

function escapeAssText(text) {
  return String(text || '')
    .replace(/\\/g, '\\\\')
    .replace(/\{/g, '(')
    .replace(/\}/g, ')')
    .replace(/\n/g, '\\N');
}

function escFont(p) {
  return String(p || '').replace(/:/g, '\\:');
}

function buildAmbientExpr(mood, dur) {
  switch (mood) {
    case 'Warm Focus':
      // Calm A-minor triad (A3 + C4 + E4) with soft slow swell
      return `aevalsrc=(0.045*sin(2*PI*220*t)+0.03*sin(2*PI*261.6*t)+0.028*sin(2*PI*329.6*t))*(0.8+0.2*sin(2*PI*0.25*t)):s=44100:d=${dur}`;
    case 'Deep Cinematic':
      // Deep atmospheric fifths (G3 + D4 + G4)
      return `aevalsrc=(0.05*sin(2*PI*196*t)+0.035*sin(2*PI*293.7*t)+0.02*sin(2*PI*392*t))*(0.7+0.3*sin(2*PI*0.18*t)):s=44100:d=${dur}`;
    case 'None':
      return null;
    default:
      // 'Minimal Pulse' — warm chord with subtle gentle pulse
      return `aevalsrc=(0.048*sin(2*PI*220*t)+0.032*sin(2*PI*329.6*t))*(0.72+0.28*sin(2*PI*1.2*t)):s=44100:d=${dur}`;
  }
}

/**
 * Cinema-grade vertical 9:16 MP4 renderer (30 fps, -crf 20, -preset veryfast, -threads 1):
 * - 4 distinct visual templates (kinetic-obsidian, editorial-luxury, minimal-type, split-explainer)
 * - Modern Lato Bold/Heavy + DejaVu Serif + automatic Hindi Devanagari font switching
 * - Smooth fade-in/out & ease-out upward slide transitions per scene
 * - Soft drop shadows, breathing vignette/glow accents, scene progress dots & equalizer bars
 * - Word-weighted caption sync matching exact ffprobe-measured voiceover duration
 * - Loud, crisp stereo 44.1 kHz AAC voiceover (gTTS / edge-tts / espeak-ng / uploaded audio)
 */
export async function renderReelVideo({
  reel,
  account,
  mediaRoot,
  resolution = '720x1280',
  includeVoiceover = true,
  includeAmbientMusic = true,
  useSavedVoiceover = false,
  existingVoiceUrl = null,
  voiceConfig = {},
  templateId = null,
  backgroundMediaPath = null,
  backgroundKind = null,
  backgroundSource = null,
}) {
  const ff = await checkFfmpegAvailable();
  if (!ff.available) {
    throw new Error('FFmpeg is not installed on this server. Use the browser Canvas 9:16 exporter instead.');
  }

  const chosenTemplate = templateId || reel.templateId || 'kinetic-obsidian';
  const musicMood = voiceConfig?.musicMood || reel.voiceoverConfig?.musicMood || 'Minimal Pulse';
  const shouldMixAmbient = Boolean(includeAmbientMusic) && musicMood !== 'None';

  const [sansFont, serifFont, labelFont, devaFont] = await Promise.all([
    findFirstExisting(SANS_FONTS),
    findFirstExisting(SERIF_FONTS),
    findFirstExisting(LABEL_FONTS),
    findFirstExisting(DEVANAGARI_FONTS),
  ]);

  const [width, height] = resolution === '1080x1920' ? [1080, 1920] : [720, 1280];
  const fps = 30;
  const scenes = Array.isArray(reel.scenes) && reel.scenes.length > 0
    ? reel.scenes
    : [{ id: 's1', label: 'REEL', durationSec: 6, narration: reel.hook || reel.title, captionText: reel.hook || reel.title }];

  const videoDir = path.join(mediaRoot, 'videos');
  const thumbDir = path.join(mediaRoot, 'thumbnails');
  const subDir = path.join(mediaRoot, 'subtitles');
  const audioDir = path.join(mediaRoot, 'audio');
  await Promise.all([
    fs.mkdir(videoDir, { recursive: true }),
    fs.mkdir(thumbDir, { recursive: true }),
    fs.mkdir(subDir, { recursive: true }),
    fs.mkdir(audioDir, { recursive: true }),
  ]);

  const stamp = Date.now();
  const fileBase = `${String(reel.id || 'reel').replace(/[^a-zA-Z0-9_-]/g, '')}_${stamp}`;
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'rf-render-'));

  try {
    // 1. Resolve Voiceover (Reuse uploaded/saved audio OR synthesize via gTTS -> edge-tts -> espeak-ng)
    let voiceWavPath = null;
    let voiceEngine = 'none';
    let voiceError = null;
    let voiceDurationSec = 0;
    let voiceoverUrlOut = null;

    if (includeVoiceover) {
      if (useSavedVoiceover && existingVoiceUrl && existingVoiceUrl.startsWith('/media/audio/')) {
        const safeName = path.basename(existingVoiceUrl);
        const candidate = path.join(audioDir, safeName);
        try {
          await fs.access(candidate);
          voiceWavPath = candidate;
          voiceoverUrlOut = `/media/audio/${safeName}`;
          voiceEngine = 'saved/uploaded audio';
        } catch {
          // fall through to synthesis
        }
      }

      if (!voiceWavPath) {
        try {
          const scriptText = scenes
            .map((s) => String(s.narration || s.captionText || '').trim())
            .filter(Boolean)
            .map((line) => (/[.!?।]$/.test(line) ? line : `${line}.`))
            .join(' ');
          const vo = await synthesizeVoiceover({
            text: scriptText,
            outDir: audioDir,
            fileBase,
            voice: voiceConfig.voice || reel.voiceoverConfig?.voice || 'en-IN-PrabhatNeural',
            speed: voiceConfig.speed || reel.voiceoverConfig?.speed || 158,
            pitch: voiceConfig.pitch || reel.voiceoverConfig?.pitch || 46,
            preferredEngine: voiceConfig.preferredEngine || 'auto',
          });
          voiceWavPath = vo.wavPath;
          voiceoverUrlOut = `/media/audio/${vo.fileName}`;
          voiceEngine = vo.engine;
        } catch (err) {
          voiceError = err.message;
          console.warn('[Video] TTS unavailable, continuing without voice track:', err.message);
        }
      }

      if (voiceWavPath) {
        try {
          const { stdout: durOut } = await execFileAsync('ffprobe', [
            '-v', 'error',
            '-show_entries', 'format=duration',
            '-of', 'default=noprint_wrappers=1:nokey=1',
            voiceWavPath,
          ]);
          const parsedDur = parseFloat(durOut.trim());
          if (Number.isFinite(parsedDur) && parsedDur > 0) {
            voiceDurationSec = parsedDur;
          }
        } catch {
          // fallback to configured durations
        }
      }
    }

    // 2. Word-weighted scene timing synced to exact voiceover duration!
    const rawTotal = scenes.reduce((acc, s) => acc + Math.max(2, Math.min(18, Number(s.durationSec) || 5)), 0);
    const totalDuration = Math.max(
      4,
      voiceDurationSec > 0 ? Math.max(voiceDurationSec + 0.5, 4) : rawTotal
    );

    const weights = scenes.map((s) => {
      const words = String(s.narration || s.captionText || '').trim().split(/\s+/).filter(Boolean).length;
      return Math.max(3, words);
    });
    const weightSum = weights.reduce((a, b) => a + b, 0) || 1;

    const syncedScenes = [];
    const sceneMeta = [];
    let cursor = 0;
    for (let i = 0; i < scenes.length; i++) {
      const s = scenes[i];
      const dur = voiceDurationSec > 0
        ? (i === scenes.length - 1 ? totalDuration - cursor : Math.max(1.8, (weights[i] / weightSum) * totalDuration))
        : Math.max(2, Math.min(18, Number(s.durationSec) || 5));
      const start = cursor;
      const end = i === scenes.length - 1 ? totalDuration : cursor + dur;
      cursor = end;

      const labelText = String(s.label || `SCENE ${i + 1}`).toUpperCase();
      const bodyRaw = String(s.captionText || s.narration || reel.title).trim();
      const wrappedBody = wrapText(bodyRaw, width >= 1000 ? 21 : 19);

      const labelFile = path.join(tmpDir, `label_${i}.txt`);
      const bodyFile = path.join(tmpDir, `body_${i}.txt`);
      await fs.writeFile(labelFile, labelText, 'utf8');
      await fs.writeFile(bodyFile, wrappedBody, 'utf8');

      syncedScenes.push({ ...s, durationSec: Number((end - start).toFixed(2)) });
      sceneMeta.push({
        start,
        end,
        dur: end - start,
        labelFile,
        bodyFile,
        labelText,
        wrappedBody,
        isHindi: hasDevanagari(bodyRaw),
        labelIsHindi: hasDevanagari(labelText),
      });
    }

    // Write synced SRT subtitles
    const srtContent = buildSrt(syncedScenes);
    const srtPath = path.join(subDir, `${fileBase}.srt`);
    await fs.writeFile(srtPath, srtContent, 'utf8');

    const handleFile = path.join(tmpDir, 'handle.txt');
    const brandFile = path.join(tmpDir, 'brand.txt');
    const titleFile = path.join(tmpDir, 'title.txt');
    await fs.writeFile(handleFile, String(account?.username || '@reelfactory'), 'utf8');
    await fs.writeFile(brandFile, `${account?.name || 'REEL FACTORY AI'}  ·  ${reel.format || 'REEL'}`.toUpperCase(), 'utf8');
    await fs.writeFile(titleFile, wrapText(reel.title || account?.name || 'REEL', 28).split('\n').slice(0, 2).join('\n'), 'utf8');

    // 3. Build rich template-specific FFmpeg video filter graph
    const bgHex = hexToFfmpegColor(account?.secondaryColor || '#0a0d12', '0x0a0d12');
    const primaryHex = hexToFfmpegColor(account?.primaryColor || '#f59e0b', '0xf59e0b');
    const accentHex = hexToFfmpegColor(account?.accentColor || '#10b981', '0x10b981');

    const filters = [
      // Gentle cinematic vignette gives depth without crushing dark space/night B-roll
      'vignette=PI/6.5',
      // Gentle atmospheric ambient accent bars breathing smoothly
      `drawbox=x=0:y=0:w=iw:h=${Math.round(height * 0.011)}:color=${primaryHex}:t=fill`,
    ];

    const padX = Math.round(width * 0.075);
    const cardW = width - padX * 2;
    const bodyBaseY = chosenTemplate === 'split-explainer' ? Math.round(height * 0.52) : Math.round(height * 0.49);

    if (chosenTemplate === 'editorial-luxury') {
      // Double hairline champagne gold frame
      filters.push(
        `drawbox=x=${padX}:y=${Math.round(height * 0.13)}:w=${cardW}:h=${Math.round(height * 0.69)}:color=${primaryHex}@0.06:t=fill`,
        `drawbox=x=${padX}:y=${Math.round(height * 0.13)}:w=${cardW}:h=${Math.round(height * 0.69)}:color=${primaryHex}@0.55:t=2`,
        `drawbox=x=${padX + 14}:y=${Math.round(height * 0.13) + 14}:w=${cardW - 28}:h=${Math.round(height * 0.69) - 28}:color=0xffffff@0.12:t=1`,
        // Subtle center divider accent
        `drawbox=x=${Math.round(width * 0.36)}:y=${Math.round(height * 0.275)}:w=${Math.round(width * 0.28)}:h=2:color=${primaryHex}@0.8:t=fill`
      );
    } else if (chosenTemplate === 'minimal-type') {
      // Clean distraction-free stage with bold accent rule
      filters.push(
        `drawbox=x=${Math.round(width * 0.41)}:y=${Math.round(height * 0.31)}:w=${Math.round(width * 0.18)}:h=6:color=${accentHex}:t=fill`
      );
    } else if (chosenTemplate === 'split-explainer') {
      // Top header card + bottom high-contrast caption block
      filters.push(
        `drawbox=x=${padX}:y=${Math.round(height * 0.11)}:w=${cardW}:h=${Math.round(height * 0.18)}:color=${primaryHex}@0.16:t=fill`,
        `drawbox=x=${padX}:y=${Math.round(height * 0.11)}:w=${cardW}:h=${Math.round(height * 0.18)}:color=${primaryHex}@0.5:t=3`,
        `drawbox=x=${padX}:y=${Math.round(height * 0.33)}:w=${cardW}:h=${Math.round(height * 0.47)}:color=0xffffff@0.055:t=fill`,
        `drawbox=x=${padX}:y=${Math.round(height * 0.33)}:w=${cardW}:h=${Math.round(height * 0.47)}:color=0xffffff@0.14:t=2`
      );
    } else {
      // kinetic-obsidian (default flagship studio template)
      filters.push(
        // Layered translucent card with glowing top band & vertical accent rails
        `drawbox=x=${padX}:y=${Math.round(height * 0.14)}:w=${cardW}:h=${Math.round(height * 0.67)}:color=0xffffff@0.05:t=fill`,
        `drawbox=x=${padX}:y=${Math.round(height * 0.14)}:w=${cardW}:h=${Math.round(height * 0.67)}:color=${primaryHex}@0.38:t=3`,
        `drawbox=x=${padX}:y=${Math.round(height * 0.14)}:w=${cardW}:h=8:color=${primaryHex}@0.85:t=fill`,
        // Subtle pill frame behind scene label
        `drawbox=x=${Math.round(width * 0.28)}:y=${Math.round(height * 0.215)}:w=${Math.round(width * 0.44)}:h=${Math.round(height * 0.055)}:color=${accentHex}@0.16:t=fill`,
        `drawbox=x=${Math.round(width * 0.28)}:y=${Math.round(height * 0.215)}:w=${Math.round(width * 0.44)}:h=${Math.round(height * 0.055)}:color=${accentHex}@0.45:t=2`
      );
    }

    // Animated scene progress dots along bottom inside frame
    const dotCount = Math.min(8, sceneMeta.length);
    if (dotCount > 1) {
      const dotW = Math.round(width * 0.05);
      const dotGap = Math.round(width * 0.022);
      const groupW = dotCount * dotW + (dotCount - 1) * dotGap;
      const startX = Math.round((width - groupW) / 2);
      const dotY = Math.round(height * 0.775);
      for (let i = 0; i < dotCount; i++) {
        const dx = startX + i * (dotW + dotGap);
        const sm = sceneMeta[i];
        const actEnable = `between(t\\,${sm.start.toFixed(2)}\\,${sm.end.toFixed(2)})`;
        filters.push(
          `drawbox=x=${dx}:y=${dotY}:w=${dotW}:h=6:color=0xffffff@0.18:t=fill`,
          `drawbox=x=${dx}:y=${dotY}:w=${dotW}:h=6:color=${accentHex}:t=fill:enable='${actEnable}'`
        );
      }
    }

    // Subtle animated equalizer wave bars above watermark when audio is enabled
    if (voiceWavPath || shouldMixAmbient) {
      const barCount = 5;
      const barW = Math.max(5, Math.round(width * 0.011));
      const barGap = Math.round(width * 0.016);
      const totalBarW = barCount * barW + (barCount - 1) * barGap;
      const bx0 = Math.round((width - totalBarW) / 2);
      const baseY = Math.round(height * 0.855);
      for (let b = 0; b < barCount; b++) {
        const freq = 4.2 + b * 1.15;
        const phase = b * 0.9;
        const bx = bx0 + b * (barW + barGap);
        const hExpr = `10+18*abs(sin(t*${freq.toFixed(2)}+${phase.toFixed(2)}))`;
        filters.push(
          `drawbox=x=${bx}:y='${baseY}-(${hExpr})/2':w=${barW}:h='${hExpr}':color=${primaryHex}@0.65:t=fill`
        );
      }
    }

    // Crisp bottom playback scrubber progress bar
    filters.push(
      `drawbox=x=0:y=${height - 14}:w=iw:h=14:color=0xffffff@0.12:t=fill`,
      `drawbox=x=0:y=${height - 14}:w='iw*t/${totalDuration.toFixed(2)}':h=14:color=${accentHex}:t=fill`
    );

    // Typography layers: Lato/Serif drawtext for Latin, libass (HarfBuzz) for flawless Hindi Devanagari shaping
    const bodyPrimaryFont = chosenTemplate === 'editorial-luxury' ? (serifFont || sansFont) : (sansFont || serifFont);
    const hdrFont = labelFont || sansFont;
    const assEvents = [];
    const headerSize = Math.round(width * 0.028);
    const labelSize = Math.round(width * 0.031);
    const bodySize = Math.round(width * (chosenTemplate === 'minimal-type' ? 0.064 : 0.058));
    const titleSize = Math.round(width * 0.042);
    const footerSize = Math.round(width * 0.032);
    const titleWrapped = wrapText(reel.title || account?.name || 'REEL', 26).split('\n').slice(0, 2).join('\n');
    const titleIsHindi = hasDevanagari(titleWrapped);

    if (bodyPrimaryFont && hdrFont) {
      filters.push(
        `drawtext=fontfile=${escFont(hdrFont)}:textfile=${brandFile}:expansion=none:fontcolor=0xe2e8f0@0.88:fontsize=${headerSize}:x=(w-text_w)/2:y=${Math.round(height * 0.068)}`,
        `drawtext=fontfile=${escFont(hdrFont)}:textfile=${handleFile}:expansion=none:fontcolor=${primaryHex}:fontsize=${footerSize}:shadowcolor=0x000000@0.55:shadowx=2:shadowy=2:x=(w-text_w)/2:y=${Math.round(height * 0.905)}`
      );

      if (chosenTemplate === 'split-explainer') {
        const titleCenterY = Math.round(height * 0.20);
        if (titleIsHindi) {
          assEvents.push(
            `Dialogue: 1,${formatAssTime(0)},${formatAssTime(totalDuration)},Title,,0,0,0,,{\\pos(${Math.round(width / 2)},${titleCenterY})}${escapeAssText(titleWrapped)}`
          );
        } else {
          filters.push(
            `drawtext=fontfile=${escFont(bodyPrimaryFont)}:textfile=${titleFile}:expansion=none:text_align=C:fontcolor=0xf8fafc:fontsize=${titleSize}:line_spacing=12:x=(w-text_w)/2:y=${titleCenterY}-text_h/2`
          );
        }
      }

      const labelY = chosenTemplate === 'split-explainer'
        ? Math.round(height * 0.375)
        : chosenTemplate === 'minimal-type'
          ? Math.round(height * 0.255)
          : Math.round(height * 0.23);

      for (const sm of sceneMeta) {
        const s = sm.start.toFixed(2);
        const e = sm.end.toFixed(2);
        const enable = `between(t\\,${s}\\,${e})`;
        const alphaExpr = `if(lt(t-${s}\\,0.32)\\,(t-${s})/0.32\\,if(gt(t\\,${e}-0.22)\\,(${e}-t)/0.22\\,1))`;
        const slideExpr = `if(lt(t-${s}\\,0.35)\\,34*pow(1-(t-${s})/0.35\\,2)\\,0)`;

        if (sm.labelIsHindi) {
          assEvents.push(
            `Dialogue: 1,${formatAssTime(sm.start)},${formatAssTime(sm.end)},Label,,0,0,0,,{\\fad(320,220)\\pos(${Math.round(width / 2)},${labelY + Math.round(labelSize / 2)})}${escapeAssText(sm.labelText)}`
          );
        } else {
          filters.push(
            `drawtext=fontfile=${escFont(hdrFont)}:textfile=${sm.labelFile}:expansion=none:fontcolor=${accentHex}:fontsize=${labelSize}:alpha='${alphaExpr}':x=(w-text_w)/2:y=${labelY}:enable='${enable}'`
          );
        }

        if (sm.isHindi) {
          assEvents.push(
            `Dialogue: 1,${formatAssTime(sm.start)},${formatAssTime(sm.end)},Body,,0,0,0,,{\\fad(320,220)\\move(${Math.round(width / 2)},${bodyBaseY + 26},${Math.round(width / 2)},${bodyBaseY},0,340)}${escapeAssText(sm.wrappedBody)}`
          );
        } else {
          filters.push(
            `drawtext=fontfile=${escFont(bodyPrimaryFont)}:textfile=${sm.bodyFile}:expansion=none:text_align=C:fontcolor=0xffffff:fontsize=${bodySize}:line_spacing=24:shadowcolor=0x000000@0.68:shadowx=3:shadowy=4:alpha='${alphaExpr}':x=(w-text_w)/2:y='${bodyBaseY}-text_h/2+${slideExpr}':enable='${enable}'`
          );
        }
      }
    }

    if (assEvents.length > 0 && devaFont) {
      const assPath = path.join(tmpDir, 'hindi.ass');
      const assAccent = hexToAssColor(account?.accentColor || '#10b981', '&H0081B910');
      const assDoc = [
        '[Script Info]',
        `PlayResX: ${width}`,
        `PlayResY: ${height}`,
        'ScriptType: v4.00+',
        '',
        '[V4+ Styles]',
        'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
        `Style: Title,Lohit Devanagari,${Math.round(titleSize * 1.15)},&H00FFFFFF,&H00FFFFFF,&H66000000,&H66000000,-1,0,0,0,100,100,0,0,1,2,2,5,60,60,20,1`,
        `Style: Label,Lohit Devanagari,${Math.round(labelSize * 1.18)},${assAccent},${assAccent},&H66000000,&H66000000,-1,0,0,0,100,100,0,0,1,1,1,5,40,40,20,1`,
        `Style: Body,Lohit Devanagari,${Math.round(bodySize * 1.15)},&H00FFFFFF,&H00FFFFFF,&H66000000,&H66000000,-1,0,0,0,100,100,0,0,1,2,3,5,60,60,20,1`,
        '',
        '[Events]',
        'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
        ...assEvents,
        '',
      ].join('\n');
      await fs.writeFile(assPath, assDoc, 'utf8');
      filters.push(`ass=${escFont(assPath)}`);
    }

    const mp4Path = path.join(videoDir, `${fileBase}.mp4`);
    let hasRealBg = false;
    const args = ['-y'];
    let preFilters = [];

    if (backgroundMediaPath) {
      try {
        await fs.access(backgroundMediaPath);
        if (backgroundKind === 'image') {
          const frames = Math.max(60, Math.ceil(totalDuration * fps));
          args.push('-i', backgroundMediaPath);
          preFilters = [
            `scale=${width * 2}:${height * 2}:force_original_aspect_ratio=increase`,
            `crop=${width * 2}:${height * 2}`,
            // Silky slow Ken Burns zoom-in capped cleanly at 1.14x
            `zoompan=z='min(zoom+0.00045,1.14)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${width}x${height}:fps=${fps}`,
            'setsar=1',
            // Dark cinematic scrim so white captions pop crisply over bright photos
            'drawbox=x=0:y=0:w=iw:h=ih:color=0x000000@0.48:t=fill',
          ];
          hasRealBg = true;
        } else {
          // Moving stock/uploaded video: strip source audio, loop seamlessly, crop center 9:16
          args.push('-stream_loop', '-1', '-an', '-i', backgroundMediaPath);
          preFilters = [
            `scale=${width}:${height}:force_original_aspect_ratio=increase`,
            `crop=${width}:${height}`,
            'setsar=1',
            `fps=${fps}`,
            // Keep stock B-roll bright & vibrant (especially dark space/night clips!) with crisp caption readability
            'eq=contrast=1.06:brightness=0.05:saturation=1.10',
            'drawbox=x=0:y=0:w=iw:h=ih:color=0x000000@0.20:t=fill',
          ];
          hasRealBg = true;
        }
      } catch {
        hasRealBg = false;
      }
    }

    if (!hasRealBg) {
      // Rich animated multi-color brand gradient (NEVER blank black even with zero API keys!)
      const c0 = bgHex;
      const c1 = primaryHex;
      const c2 = accentHex;
      args.push(
        '-f', 'lavfi',
        '-i',
        `gradients=s=${width}x${height}:r=${fps}:c0=${c0}:c1=${c1}:c2=${c2}:x0=0:y0=0:x1=${width}:y1=${height}:speed=0.025:d=${totalDuration.toFixed(2)}`
      );
      preFilters = [
        // Darken gradient smoothly so white studio captions read crisply over the rich moving glow
        'drawbox=x=0:y=0:w=iw:h=ih:color=0x000000@0.54:t=fill',
      ];
    }

    const allVideoFilters = [...preFilters, ...filters].join(',');
    const ambientExpr = shouldMixAmbient ? buildAmbientExpr(musicMood, totalDuration.toFixed(2)) : null;

    // Warm podcast-style voice mastering (removes rumble, lifts vocal clarity, smooths peaks)
    const voMaster = `aformat=sample_rates=44100:channel_layouts=stereo,highpass=f=80,equalizer=f=240:t=q:w=1.2:g=2,equalizer=f=3400:t=q:w=1.5:g=2,acompressor=threshold=-18dB:ratio=2.8:attack=10:release=140,apad=whole_dur=${totalDuration.toFixed(2)},volume=2.0,alimiter=limit=0.95`;

    if (voiceWavPath && ambientExpr) {
      args.push(
        '-i', voiceWavPath,
        '-f', 'lavfi',
        '-i', ambientExpr,
        '-filter_complex',
        `[0:v]${allVideoFilters}[vout];` +
          `[2:a]aformat=sample_rates=44100:channel_layouts=stereo,lowpass=f=1200,volume=0.32[amb];` +
          `[1:a]${voMaster}[vo];` +
          `[vo][amb]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[aout]`,
        '-map', '[vout]',
        '-map', '[aout]'
      );
    } else if (voiceWavPath) {
      args.push(
        '-i', voiceWavPath,
        '-filter_complex',
        `[0:v]${allVideoFilters}[vout];[1:a]${voMaster}[aout]`,
        '-map', '[vout]',
        '-map', '[aout]'
      );
    } else if (ambientExpr) {
      args.push(
        '-f', 'lavfi',
        '-i', ambientExpr,
        '-filter_complex',
        `[0:v]${allVideoFilters}[vout];[1:a]aformat=sample_rates=44100:channel_layouts=stereo,lowpass=f=1200,volume=0.85[aout]`,
        '-map', '[vout]',
        '-map', '[aout]'
      );
    } else {
      args.push('-vf', allVideoFilters);
    }

    args.push(
      '-threads', '1',
      '-c:v', 'libx264',
      '-preset', 'veryfast',
      '-crf', hasRealBg ? '21' : '20',
      '-pix_fmt', 'yuv420p',
      '-movflags', '+faststart',
      '-c:a', 'aac',
      '-ar', '44100',
      '-ac', '2',
      '-b:a', '128k',
      '-t', totalDuration.toFixed(2),
      mp4Path
    );

    await execFileAsync('ffmpeg', args, { timeout: 180000 });

    // 4. Extract crisp JPEG thumbnail after entrance animation settles (~0.9s)
    const thumbPath = path.join(thumbDir, `${fileBase}.jpg`);
    await execFileAsync('ffmpeg', [
      '-y',
      '-ss', '0.9',
      '-i', mp4Path,
      '-frames:v', '1',
      '-q:v', '2',
      thumbPath,
    ]);

    const stat = await fs.stat(mp4Path);
    return {
      videoUrl: `/media/videos/${fileBase}.mp4`,
      thumbnailUrl: `/media/thumbnails/${fileBase}.jpg`,
      srtUrl: `/media/subtitles/${fileBase}.srt`,
      voiceoverUrl: voiceoverUrlOut,
      hasVoiceover: Boolean(voiceWavPath),
      hasAmbientMusic: Boolean(ambientExpr),
      voiceEngine,
      voiceError,
      templateUsed: chosenTemplate,
      musicMood: shouldMixAmbient ? musicMood : 'None',
      backgroundUsed: hasRealBg ? (backgroundSource || backgroundKind || 'custom') : 'animated-gradient',
      srtContent,
      durationSec: Number(totalDuration.toFixed(2)),
      resolution: `${width}x${height}`,
      fps,
      sizeBytes: stat.size,
      engine: hasRealBg ? 'ffmpeg-studio-broll-v3' : 'ffmpeg-studio-gradient-v3',
    };
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}
