import type { InstagramAccount, Reel } from '../types';
import { totalDuration } from './format';

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 6);
}

function drawFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  reel: Reel,
  account: InstagramAccount,
  elapsed: number,
  total: number
) {
  let cursor = 0;
  let active = reel.scenes[0] || { id: 's', label: 'REEL', durationSec: 5, captionText: reel.hook || reel.title, narration: '' };
  let sceneProgress = 0;
  for (const s of reel.scenes) {
    const dur = Math.max(2, s.durationSec || 5);
    if (elapsed >= cursor && elapsed <= cursor + dur) {
      active = s;
      sceneProgress = (elapsed - cursor) / dur;
      break;
    }
    cursor += dur;
  }

  // Deep obsidian brand-tinted gradient
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, account.secondaryColor || '#090b0e');
  grad.addColorStop(1, '#06080b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Top accent ribbon
  ctx.fillStyle = account.primaryColor || '#f59e0b';
  ctx.fillRect(0, 0, width, Math.round(height * 0.01));

  // Center editorial frame
  const padX = Math.round(width * 0.08);
  const frameY = Math.round(height * 0.14);
  const frameH = Math.round(height * 0.68);
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  ctx.fillRect(padX, frameY, width - padX * 2, frameH);
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  ctx.strokeRect(padX, frameY, width - padX * 2, frameH);

  // Header brand line
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(226,232,240,0.78)';
  ctx.font = `600 ${Math.round(width * 0.03)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(`${account.name.toUpperCase()}  ·  ${reel.format.toUpperCase()}`, width / 2, Math.round(height * 0.09));

  // Scene label pill text
  ctx.fillStyle = account.accentColor || '#10b981';
  ctx.font = `700 ${Math.round(width * 0.032)}px "JetBrains Mono", monospace`;
  ctx.fillText((active.label || 'SCENE').toUpperCase(), width / 2, Math.round(height * 0.25));

  // Subtle fade-in motion for main caption
  const alpha = Math.min(1, sceneProgress * 4.5);
  ctx.save();
  ctx.globalAlpha = Math.max(0.25, alpha);
  ctx.fillStyle = '#ffffff';
  const fontSize = Math.round(width * 0.062);
  ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
  const lines = wrapLines(ctx, active.captionText || active.narration || reel.title, width - padX * 2 - 80);
  const lineH = fontSize * 1.28;
  const startY = height / 2 - ((lines.length - 1) * lineH) / 2;
  lines.forEach((line, i) => ctx.fillText(line, width / 2, startY + i * lineH));
  ctx.restore();

  // Watermark handle
  ctx.fillStyle = account.primaryColor || '#f59e0b';
  ctx.font = `700 ${Math.round(width * 0.034)}px "JetBrains Mono", monospace`;
  ctx.fillText(account.username, width / 2, Math.round(height * 0.89));

  // Bottom progress bar
  const pct = total > 0 ? Math.min(1, elapsed / total) : 0;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(0, height - 14, width, 14);
  ctx.fillStyle = account.accentColor || '#10b981';
  ctx.fillRect(0, height - 14, width * pct, 14);
}

export function generateThumbnailDataUrl(reel: Reel, account: InstagramAccount): string {
  const canvas = document.createElement('canvas');
  canvas.width = 540;
  canvas.height = 960;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  drawFrame(ctx, 540, 960, reel, account, 1.0, Math.max(5, totalDuration(reel.scenes)));
  return canvas.toDataURL('image/jpeg', 0.88);
}

export async function renderBrowserVideo(
  reel: Reel,
  account: InstagramAccount,
  resolution: '1080x1920' | '720x1280',
  onProgress?: (pct: number) => void
): Promise<{ blobUrl: string; thumbnailUrl: string; mimeType: string; sizeBytes: number; durationSec: number }> {
  const [w, h] = resolution === '720x1280' ? [720, 1280] : [1080, 1920];
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D not supported on this device.');

  const total = Math.min(30, Math.max(4, totalDuration(reel.scenes)));
  const stream = canvas.captureStream(24);
  const preferredMime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((m) =>
    typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)
  );
  if (!preferredMime) {
    throw new Error('Browser video recording (MediaRecorder) is unavailable here. Use Server FFmpeg Render instead.');
  }

  const recorder = new MediaRecorder(stream, { mimeType: preferredMime, videoBitsPerSecond: 2_500_000 });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const done = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: preferredMime }));
    recorder.onerror = () => reject(new Error('MediaRecorder failed during export.'));
  });

  recorder.start();
  const start = performance.now();
  await new Promise<void>((resolve) => {
    const tick = () => {
      const elapsed = (performance.now() - start) / 1000;
      drawFrame(ctx, w, h, reel, account, Math.min(elapsed, total), total);
      onProgress?.(Math.min(100, Math.round((elapsed / total) * 100)));
      if (elapsed >= total) {
        recorder.stop();
        resolve();
      } else {
        requestAnimationFrame(tick);
      }
    };
    tick();
  });

  const blob = await done;
  const thumbnailUrl = generateThumbnailDataUrl(reel, account);
  return {
    blobUrl: URL.createObjectURL(blob),
    thumbnailUrl,
    mimeType: preferredMime,
    sizeBytes: blob.size,
    durationSec: total,
  };
}

export function generateFfmpegCliScript(reel: Reel, account: InstagramAccount): string {
  const safeName = reel.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32);
  const dur = Math.max(4, totalDuration(reel.scenes));
  return `#!/usr/bin/env bash
# Zero-budget FFmpeg 1080x1920 9:16 build script for: ${reel.title}
# Account: ${account.username} (${account.niche})
# Usage: bash render-${safeName}.sh

ffmpeg -y \\
  -f lavfi -i "color=c=${(account.secondaryColor || '#090b0e').replace('#', '0x')}:s=1080x1920:r=30:d=${dur}" \\
  -f lavfi -i "sine=frequency=110:sample_rate=44100:duration=${dur}" \\
  -vf "subtitles=${safeName}.srt:force_style='FontSize=18,Alignment=2,MarginV=120'" \\
  -af "volume=0.05,lowpass=f=320" \\
  -c:v libx264 -pix_fmt yuv420p -movflags +faststart -c:a aac -shortest \\
  "${safeName}-1080x1920.mp4"
`;
}
