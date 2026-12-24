import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { synthesizeVoiceover } from './voiceEngine.mjs';

const execFileAsync = promisify(execFile);

const FONT_CANDIDATES = [
  '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
  '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
  '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf',
];

async function findFont() {
  for (const candidate of FONT_CANDIDATES) {
    try {
      await fs.access(candidate);
      return candidate;
    } catch {
      // continue
    }
  }
  return null;
}

export async function checkFfmpegAvailable() {
  try {
    const { stdout } = await execFileAsync('ffmpeg', ['-version']);
    return { available: true, version: stdout.split('\n')[0] || 'ffmpeg' };
  } catch {
    return { available: false, version: null };
  }
}

function wrapText(text, maxChars = 24) {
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
  return lines.slice(0, 5).join('\n');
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

/**
 * Renders a real vertical 9:16 MP4 video using FFmpeg with:
 * - 1080x1920 resolution (or compact 720x1280 for fast low-CPU renders)
 * - Brand color canvas + kinetic progress bar
 * - Burnt-in wrapped scene captions via drawtext textfiles (injection-safe)
 * - Optional espeak-ng voiceover mixed with original procedural ambient bed
 * - Account handle watermark + header pill
 * - Real JPEG thumbnail extraction + SRT subtitle export
 */
export async function renderReelVideo({
  reel,
  account,
  mediaRoot,
  resolution = '1080x1920',
  includeVoiceover = true,
  includeAmbientMusic = true,
  voiceConfig = {},
}) {
  const ff = await checkFfmpegAvailable();
  if (!ff.available) {
    throw new Error('FFmpeg is not installed on this server. Use the browser Canvas 9:16 exporter instead.');
  }
  const fontPath = await findFont();
  const [width, height] = resolution === '720x1280' ? [720, 1280] : [1080, 1920];
  const fps = 24;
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
  const fileBase = `${reel.id.replace(/[^a-zA-Z0-9_-]/g, '')}_${stamp}`;
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'rf-render-'));

  try {
    // 1. Write SRT subtitles
    const srtContent = buildSrt(scenes);
    const srtPath = path.join(subDir, `${fileBase}.srt`);
    await fs.writeFile(srtPath, srtContent, 'utf8');

    // 2. Write per-scene text files (avoids FFmpeg drawtext escaping bugs completely)
    const sceneMeta = [];
    let t = 0;
    for (let i = 0; i < scenes.length; i++) {
      const s = scenes[i];
      const dur = Math.max(2, Math.min(18, Number(s.durationSec) || 5));
      const labelFile = path.join(tmpDir, `label_${i}.txt`);
      const bodyFile = path.join(tmpDir, `body_${i}.txt`);
      await fs.writeFile(labelFile, String(s.label || `SCENE ${i + 1}`).toUpperCase(), 'utf8');
      await fs.writeFile(bodyFile, wrapText(s.captionText || s.narration || reel.title, width >= 1000 ? 22 : 20), 'utf8');
      sceneMeta.push({ start: t, end: t + dur, dur, labelFile, bodyFile });
      t += dur;
    }
    const totalSceneDuration = Math.max(4, t);

    const handleFile = path.join(tmpDir, 'handle.txt');
    const brandFile = path.join(tmpDir, 'brand.txt');
    await fs.writeFile(handleFile, String(account?.username || '@reelfactory'), 'utf8');
    await fs.writeFile(brandFile, `${account?.name || 'REEL FACTORY AI'}  ·  ${reel.format || 'REEL'}`.toUpperCase(), 'utf8');

    // 3. Optional free voiceover audio via espeak-ng (measured so video never cuts off voice)
    let voiceWavPath = null;
    let voiceError = null;
    let voiceDurationSec = 0;
    if (includeVoiceover) {
      try {
        const scriptText = scenes
          .map((s) => String(s.narration || s.captionText || '').trim())
          .filter(Boolean)
          .map((line) => (/[.!?]$/.test(line) ? line : `${line}.`))
          .join(' ');
        const vo = await synthesizeVoiceover({
          text: scriptText,
          outDir: audioDir,
          fileBase,
          voice: voiceConfig.voice || 'en-us',
          speed: voiceConfig.speed || 158,
          pitch: voiceConfig.pitch || 46,
        });
        voiceWavPath = vo.wavPath;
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
          // fall back to scene duration
        }
      } catch (err) {
        voiceError = err.message;
        console.warn('[Video] espeak-ng unavailable, continuing without voice track:', err.message);
      }
    }

    // Ensure video is long enough to contain the entire spoken voiceover plus a clean 0.6s outro tail
    const totalDuration = Math.max(totalSceneDuration, voiceDurationSec > 0 ? Math.ceil(voiceDurationSec + 0.6) : 0);

    // 4. Build FFmpeg filter graph
    const bgHex = hexToFfmpegColor(account?.secondaryColor || '#0b0e14', '0x0b0e14');
    const primaryHex = hexToFfmpegColor(account?.primaryColor || '#f59e0b', '0xf59e0b');
    const accentHex = hexToFfmpegColor(account?.accentColor || '#10b981', '0x10b981');

    const filters = [
      // Subtle top & bottom editorial frames
      `drawbox=x=0:y=0:w=iw:h=${Math.round(height * 0.012)}:color=${primaryHex}:t=fill`,
      `drawbox=x=${Math.round(width * 0.07)}:y=${Math.round(height * 0.14)}:w=${Math.round(width * 0.86)}:h=${Math.round(height * 0.68)}:color=0xffffff@0.05:t=fill`,
      `drawbox=x=${Math.round(width * 0.07)}:y=${Math.round(height * 0.14)}:w=${Math.round(width * 0.86)}:h=${Math.round(height * 0.68)}:color=${primaryHex}@0.28:t=3`,
      // Animated horizontal progress bar at bottom
      `drawbox=x=0:y=${height - 16}:w='iw*t/${totalDuration.toFixed(2)}':h=16:color=${accentHex}:t=fill`,
    ];

    if (fontPath) {
      const escapedFont = fontPath.replace(/:/g, '\\:');
      const headerSize = Math.round(width * 0.028);
      const labelSize = Math.round(width * 0.032);
      const bodySize = Math.round(width * 0.056);
      const footerSize = Math.round(width * 0.032);

      filters.push(
        `drawtext=fontfile=${escapedFont}:textfile=${brandFile}:expansion=none:fontcolor=0xe2e8f0@0.85:fontsize=${headerSize}:x=(w-text_w)/2:y=${Math.round(height * 0.075)}`,
        `drawtext=fontfile=${escapedFont}:textfile=${handleFile}:expansion=none:fontcolor=${primaryHex}:fontsize=${footerSize}:x=(w-text_w)/2:y=${Math.round(height * 0.89)}`
      );

      for (let i = 0; i < sceneMeta.length; i++) {
        const sm = sceneMeta[i];
        const endT = i === sceneMeta.length - 1 ? totalDuration : sm.end;
        const enable = `between(t\\,${sm.start.toFixed(2)}\\,${endT.toFixed(2)})`;
        filters.push(
          `drawtext=fontfile=${escapedFont}:textfile=${sm.labelFile}:expansion=none:fontcolor=${accentHex}:fontsize=${labelSize}:x=(w-text_w)/2:y=${Math.round(height * 0.23)}:enable='${enable}'`,
          `drawtext=fontfile=${escapedFont}:textfile=${sm.bodyFile}:expansion=none:text_align=C:fontcolor=0xffffff:fontsize=${bodySize}:line_spacing=22:x=(w-text_w)/2:y=(h-text_h)/2:enable='${enable}'`
        );
      }
    }

    const mp4Path = path.join(videoDir, `${fileBase}.mp4`);
    const args = [
      '-y',
      '-f', 'lavfi',
      '-i', `color=c=${bgHex}:s=${width}x${height}:r=${fps}:d=${totalDuration.toFixed(2)}`,
    ];

    // Gentle, Android-speaker-audible copyright-free warm chord bed (A3 + E4)
    const ambientSrc = `aevalsrc=0.05*sin(2*PI*220*t)+0.035*sin(2*PI*330*t):s=44100:d=${totalDuration.toFixed(2)}`;

    if (voiceWavPath && includeAmbientMusic) {
      // normalize=0 prevents FFmpeg amix from cutting voiceover volume in half (-6 dB)
      args.push(
        '-i', voiceWavPath,
        '-f', 'lavfi',
        '-i', ambientSrc,
        '-filter_complex',
        `[0:v]${filters.join(',')}[vout];` +
          `[2:a]aformat=sample_rates=44100:channel_layouts=stereo,lowpass=f=1200,volume=0.35[amb];` +
          `[1:a]aformat=sample_rates=44100:channel_layouts=stereo,apad=whole_dur=${totalDuration.toFixed(2)},volume=2.2,alimiter=limit=0.95[vo];` +
          `[vo][amb]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[aout]`,
        '-map', '[vout]',
        '-map', '[aout]'
      );
    } else if (voiceWavPath) {
      args.push(
        '-i', voiceWavPath,
        '-filter_complex',
        `[0:v]${filters.join(',')}[vout];` +
          `[1:a]aformat=sample_rates=44100:channel_layouts=stereo,apad=whole_dur=${totalDuration.toFixed(2)},volume=2.2,alimiter=limit=0.95[aout]`,
        '-map', '[vout]',
        '-map', '[aout]'
      );
    } else if (includeAmbientMusic) {
      args.push(
        '-f', 'lavfi',
        '-i', ambientSrc,
        '-filter_complex',
        `[0:v]${filters.join(',')}[vout];[1:a]aformat=sample_rates=44100:channel_layouts=stereo,lowpass=f=1200,volume=0.8[aout]`,
        '-map', '[vout]',
        '-map', '[aout]'
      );
    } else {
      args.push('-vf', filters.join(','));
    }

    args.push(
      '-threads', '1',
      '-c:v', 'libx264',
      '-preset', 'ultrafast',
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

    // 5. Extract real thumbnail JPEG at 1.2s
    const thumbPath = path.join(thumbDir, `${fileBase}.jpg`);
    await execFileAsync('ffmpeg', [
      '-y',
      '-ss', '1.2',
      '-i', mp4Path,
      '-frames:v', '1',
      '-q:v', '3',
      thumbPath,
    ]);

    const stat = await fs.stat(mp4Path);
    return {
      videoUrl: `/media/videos/${fileBase}.mp4`,
      thumbnailUrl: `/media/thumbnails/${fileBase}.jpg`,
      srtUrl: `/media/subtitles/${fileBase}.srt`,
      voiceoverUrl: voiceWavPath ? `/media/audio/${fileBase}.wav` : null,
      hasVoiceover: Boolean(voiceWavPath),
      hasAmbientMusic: Boolean(includeAmbientMusic),
      voiceError,
      srtContent,
      durationSec: totalDuration,
      resolution: `${width}x${height}`,
      sizeBytes: stat.size,
      engine: 'ffmpeg-local',
    };
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}
