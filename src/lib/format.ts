export function fmtNum(n: number): string {
  if (!Number.isFinite(n)) return '0';
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (Math.abs(n) >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return Math.round(n).toLocaleString();
}

export function fmtDate(iso?: string | null): string {
  if (!iso) return 'Unscheduled';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Unscheduled';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function fmtDateTime(iso?: string | null): string {
  if (!iso) return 'Unscheduled';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Unscheduled';
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function calcEngagementRate(row: {
  reach: number;
  views: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
}): number {
  const denom = row.reach > 0 ? row.reach : row.views;
  if (denom <= 0) return 0;
  return ((row.likes + row.comments + row.shares + row.saves) / denom) * 100;
}

export function totalDuration(scenes: { durationSec: number }[]): number {
  return scenes.reduce((acc, s) => acc + (Number(s.durationSec) || 0), 0);
}

export function fingerprint(text: string): string {
  const norm = text.toLowerCase().trim().replace(/\s+/g, ' ');
  let hash = 5381;
  for (let i = 0; i < norm.length; i++) {
    hash = ((hash << 5) + hash) ^ norm.charCodeAt(i);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`;
}

export function formatSrtTime(sec: number): string {
  const totalMs = Math.max(0, Math.round(sec * 1000));
  const ms = totalMs % 1000;
  const s = Math.floor(totalMs / 1000) % 60;
  const m = Math.floor(totalMs / 60000) % 60;
  const h = Math.floor(totalMs / 3600000);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

export function buildSrt(scenes: { durationSec: number; captionText?: string; narration?: string }[]): string {
  let cursor = 0;
  return scenes
    .map((scene, idx) => {
      const dur = Math.max(2, Number(scene.durationSec) || 5);
      const start = formatSrtTime(cursor);
      const end = formatSrtTime(cursor + dur - 0.1);
      cursor += dur;
      return `${idx + 1}\n${start} --> ${end}\n${(scene.captionText || scene.narration || '').trim()}\n`;
    })
    .join('\n');
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
