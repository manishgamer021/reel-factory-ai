import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function checkTtsAvailable() {
  try {
    await execFileAsync('espeak-ng', ['--version']);
    return { available: true, engine: 'espeak-ng (free local TTS)' };
  } catch {
    return { available: false, engine: 'browser Web Speech API fallback' };
  }
}

export async function synthesizeVoiceover({
  text,
  outDir,
  fileBase,
  voice = 'en-us',
  speed = 158,
  pitch = 46,
}) {
  const cleanText = String(text || '').trim().slice(0, 3000);
  if (!cleanText) {
    throw new Error('Narration text is empty.');
  }
  await fs.mkdir(outDir, { recursive: true });
  const wavPath = path.join(outDir, `${fileBase}.wav`);
  const safeVoice = /^[a-zA-Z0-9+_-]+$/.test(voice) ? voice : 'en-us';
  const safeSpeed = Math.max(90, Math.min(260, Number(speed) || 158));
  const safePitch = Math.max(10, Math.min(90, Number(pitch) || 46));

  await execFileAsync('espeak-ng', [
    '-v', safeVoice,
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
    engine: 'espeak-ng',
  };
}
