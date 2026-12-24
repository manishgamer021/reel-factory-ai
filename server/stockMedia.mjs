import fs from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const NICHE_QUERIES = {
  'Luxury Lifestyle': 'luxury car',
  Motivation: 'sunrise mountain',
  'AI and Technology': 'technology',
  'Business and Finance': 'city night',
  'Facts and Knowledge': 'space earth',
};

const ALLOWED_MEDIA_HOSTS = [
  'cdn.pixabay.com',
  'pixabay.com',
  'videos.pexels.com',
  'player.vimeo.com',
  'images.pexels.com',
];

export function getStockConfig() {
  const pixabay = Boolean(process.env.PIXABAY_API_KEY);
  const pexels = Boolean(process.env.PEXELS_API_KEY);
  return {
    configured: pixabay || pexels,
    pixabay,
    pexels,
    providers: [
      ...(pixabay ? ['Pixabay'] : []),
      ...(pexels ? ['Pexels'] : []),
    ],
  };
}

export function getDefaultQueryForNiche(niche = '', title = '') {
  if (NICHE_QUERIES[niche]) return NICHE_QUERIES[niche];
  const cleanTitle = String(title || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 3 && !['this', 'that', 'with', 'from', 'your', 'about', 'what', 'when', 'how', 'why'].includes(w))
    .slice(0, 2)
    .join(' ');
  return cleanTitle || 'abstract';
}

export function isAllowedStockUrl(rawUrl) {
  try {
    const u = new URL(String(rawUrl || ''));
    if (u.protocol !== 'https:') return false;
    return ALLOWED_MEDIA_HOSTS.some((h) => u.hostname === h || u.hostname.endsWith(`.${h}`));
  } catch {
    return false;
  }
}

async function searchPixabayVideos(query, count = 6) {
  const key = process.env.PIXABAY_API_KEY;
  if (!key) return [];
  const url = `https://pixabay.com/api/videos/?${new URLSearchParams({
    key,
    q: String(query || 'technology').slice(0, 60),
    per_page: String(Math.max(4, Math.min(12, count))),
    safesearch: 'true',
  })}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(`Pixabay HTTP ${res.status}${txt ? `: ${txt.slice(0, 80)}` : ''}`);
  }
  const data = await res.json();
  return (Array.isArray(data.hits) ? data.hits : []).map((hit) => {
    const v = hit.videos || {};
    // Pick medium/small <= 1280px so Render 512MB stays fast & safe
    const picked = (v.medium?.url && (!v.medium.size || v.medium.size <= 19_000_000) ? v.medium : null)
      || (v.small?.url ? v.small : null)
      || (v.tiny?.url ? v.tiny : null)
      || (v.large?.url ? v.large : null);
    if (!picked?.url) return null;
    const isPortrait = (picked.height || 0) >= (picked.width || 1);
    return {
      id: `px_${hit.id}`,
      provider: 'pixabay',
      title: String(hit.tags || query).split(',')[0].trim() || 'Stock clip',
      author: String(hit.user || 'Pixabay creator'),
      durationSec: Number(hit.duration) || 0,
      width: Number(picked.width) || 0,
      height: Number(picked.height) || 0,
      isPortrait,
      videoUrl: picked.url,
      thumbnailUrl: picked.thumbnail || v.small?.thumbnail || v.medium?.thumbnail || hit.userImageURL || '',
      pageUrl: hit.pageURL || 'https://pixabay.com/videos/',
      license: 'Pixabay Content License (Free)',
    };
  }).filter(Boolean);
}

async function searchPexelsVideos(query, count = 6) {
  const key = process.env.PEXELS_API_KEY;
  if (!key) return [];
  const url = `https://api.pexels.com/videos/search?${new URLSearchParams({
    query: String(query || 'technology').slice(0, 60),
    per_page: String(Math.max(4, Math.min(12, count))),
    orientation: 'portrait',
    size: 'medium',
  })}`;
  const res = await fetch(url, {
    headers: { Authorization: key },
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) throw new Error(`Pexels HTTP ${res.status}`);
  const data = await res.json();
  return (Array.isArray(data.videos) ? data.videos : []).map((vid) => {
    const files = (Array.isArray(vid.video_files) ? vid.video_files : [])
      .filter((f) => f.file_type === 'video/mp4' && f.link);
    files.sort((a, b) => {
      const aScore = (a.width <= 1080 ? 100 : 0) + (a.height >= a.width ? 50 : 0) + (a.width >= 540 ? 20 : 0);
      const bScore = (b.width <= 1080 ? 100 : 0) + (b.height >= b.width ? 50 : 0) + (b.width >= 540 ? 20 : 0);
      return bScore - aScore || (a.width || 9999) - (b.width || 9999);
    });
    const picked = files[0];
    if (!picked) return null;
    return {
      id: `pl_${vid.id}`,
      provider: 'pexels',
      title: String(query).slice(0, 40),
      author: String(vid.user?.name || 'Pexels creator'),
      durationSec: Number(vid.duration) || 0,
      width: Number(picked.width) || 0,
      height: Number(picked.height) || 0,
      isPortrait: (picked.height || 0) >= (picked.width || 1),
      videoUrl: picked.link,
      thumbnailUrl: vid.image || '',
      pageUrl: vid.url || 'https://www.pexels.com/videos/',
      license: 'Pexels License (Free)',
    };
  }).filter(Boolean);
}

export async function searchStockVideos({ query, niche = '', title = '', count = 6 }) {
  const cfg = getStockConfig();
  const primaryQuery = String(query || '').trim() || getDefaultQueryForNiche(niche, title);
  if (!cfg.configured) {
    return {
      configured: false,
      query: primaryQuery,
      providers: [],
      clips: [],
      message: 'Add free PIXABAY_API_KEY or PEXELS_API_KEY in Render Environment to search moving HD B-roll clips, or upload your own MP4/JPG.',
    };
  }

  // Try user/niche query first, then single-word & universal cinematic fallbacks so Pixabay never returns 0 blank clips
  const candidateQueries = Array.from(
    new Set(
      [
        primaryQuery,
        primaryQuery.split(/\s+/)[0],
        'city',
        'abstract',
      ].filter((q) => q && q.length >= 2)
    )
  );

  const errors = [];
  let results = [];
  let usedQuery = primaryQuery;

  for (const qTry of candidateQueries) {
    usedQuery = qTry;
    if (cfg.pexels) {
      try {
        results.push(...await searchPexelsVideos(qTry, count));
      } catch (err) {
        errors.push(err.message);
      }
    }
    if (cfg.pixabay) {
      try {
        results.push(...await searchPixabayVideos(qTry, count));
      } catch (err) {
        errors.push(err.message);
      }
    }
    if (results.length > 0) break;
  }

  results.sort((a, b) => Number(b.isPortrait) - Number(a.isPortrait));
  return {
    configured: true,
    query: usedQuery,
    providers: cfg.providers,
    clips: results.slice(0, 12),
    errors: errors.length > 0 ? errors : undefined,
  };
}

/**
 * Streams a trusted Pixabay/Pexels clip straight to disk (keeps RAM tiny on 512MB containers).
 * Enforces HTTPS allowlist and 20 MB cap.
 */
export async function downloadStockClipToFile(rawUrl, destPath) {
  if (!isAllowedStockUrl(rawUrl)) {
    throw new Error('Blocked untrusted background video URL. Only official Pixabay / Pexels HTTPS links are allowed.');
  }
  const res = await fetch(rawUrl, {
    redirect: 'follow',
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; ReelFactoryAI/1.0)',
      Accept: 'video/mp4,video/*;q=0.9,*/*;q=0.5',
    },
    signal: AbortSignal.timeout(35000),
  });
  if (!res.ok || !res.body) {
    throw new Error(`Stock video download failed (HTTP ${res.status})`);
  }
  const ctype = String(res.headers.get('content-type') || '').toLowerCase();
  if (ctype && !ctype.includes('video') && !ctype.includes('octet-stream')) {
    throw new Error(`Unexpected stock response type (${ctype})`);
  }
  const maxBytes = 20 * 1024 * 1024;
  const contentLen = Number(res.headers.get('content-length') || 0);
  if (contentLen > maxBytes) {
    throw new Error('Selected stock clip exceeds 20 MB free-tier safety limit. Pick a smaller clip.');
  }
  const fileStream = createWriteStream(destPath);
  let bytes = 0;
  const nodeStream = Readable.fromWeb(res.body);
  nodeStream.on('data', (chunk) => {
    bytes += chunk.length;
    if (bytes > maxBytes) {
      nodeStream.destroy(new Error('Stock clip exceeded 20 MB limit during download.'));
    }
  });
  await pipeline(nodeStream, fileStream);
  if (bytes < 20_000) {
    await fs.rm(destPath, { force: true }).catch(() => {});
    throw new Error('Downloaded stock clip was too small/empty.');
  }
  console.log(`[Stock] Downloaded ${Math.round(bytes / 1024)} KB clip (${ctype || 'mp4'})`);
  return { destPath, sizeBytes: bytes };
}

export async function saveUploadedBackground({ base64Data, originalName = 'bg.mp4', bgDir, fileBase }) {
  const cleaned = String(base64Data || '').replace(/^data:[^;]+;base64,/, '');
  const buf = Buffer.from(cleaned, 'base64');
  if (buf.length < 512) throw new Error('Uploaded background file appears empty.');
  if (buf.length > 15 * 1024 * 1024) throw new Error('Background file exceeds 15 MB limit.');

  const extMatch = String(originalName).toLowerCase().match(/\.(mp4|mov|webm|mkv|jpg|jpeg|png|webp)$/);
  const ext = extMatch ? extMatch[1] : 'mp4';
  const kind = ['jpg', 'jpeg', 'png', 'webp'].includes(ext) ? 'image' : 'video';

  await fs.mkdir(bgDir, { recursive: true });
  const fileName = `${fileBase}.${ext}`;
  const filePath = path.join(bgDir, fileName);
  await fs.writeFile(filePath, buf);

  return {
    backgroundUrl: `/media/backgrounds/${fileName}`,
    fileName,
    kind,
    sizeBytes: buf.length,
  };
}
