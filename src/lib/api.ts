import type { InstagramAccount, Reel, ReelFormat, ReelIdea, ServerStatus, StockClip } from '../types';

async function safeJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error || `HTTP ${res.status}`) as Error & { status?: number; payload?: unknown };
    err.status = res.status;
    err.payload = data;
    throw err;
  }
  return data as T;
}

export async function fetchServerStatus(): Promise<ServerStatus> {
  try {
    const data = await safeJson<Omit<ServerStatus, 'online'>>('/api/status');
    return { ...data, online: true };
  } catch {
    return {
      online: false,
      zeroBudgetMode: true,
      aiEngine: 'local_free',
      geminiConfigured: false,
      ffmpeg: { available: false, version: null },
      tts: { available: false, engine: 'browser Web Speech API' },
      meta: { configured: false },
      supabaseConfigured: false,
      approvalGateEnforced: true,
    };
  }
}

export async function apiGenerateIdeas(payload: {
  accountId: string;
  format: ReelFormat;
  count: number;
  existingFingerprints: string[];
}): Promise<{ ideas: ReelIdea[]; engineSource: 'gemini_free' | 'local_free' }> {
  return safeJson('/api/ai/ideas', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function apiGenerateDraft(payload: {
  accountId: string;
  topic?: string;
  hook?: string;
  format: ReelFormat;
}) {
  return safeJson<{ draft: Partial<Reel> & { title: string; engineSource: 'gemini_free' | 'local_free' } }>('/api/ai/generate-draft', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function apiSynthesizeVoice(payload: {
  text: string;
  voice: string;
  speed: number;
  pitch: number;
  reelId: string;
  preferredEngine?: 'auto' | 'gtts' | 'edge' | 'espeak';
}) {
  return safeJson<{ ok: boolean; audioUrl: string; sizeBytes: number; engine: string }>('/api/voice/synthesize', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function apiUploadVoice(payload: {
  base64Data: string;
  originalName: string;
  reelId: string;
}) {
  return safeJson<{ ok: boolean; audioUrl: string; sizeBytes: number; engine: string }>('/api/voice/upload', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function apiSearchStock(payload: {
  q?: string;
  niche?: string;
  title?: string;
  count?: number;
}) {
  const params = new URLSearchParams();
  if (payload.q) params.set('q', payload.q);
  if (payload.niche) params.set('niche', payload.niche);
  if (payload.title) params.set('title', payload.title);
  if (payload.count) params.set('count', String(payload.count));
  return safeJson<{
    configured: boolean;
    query: string;
    providers: string[];
    clips: StockClip[];
    message?: string;
    errors?: string[];
  }>(`/api/media/stock?${params.toString()}`);
}

export async function apiUploadBackground(payload: {
  base64Data: string;
  originalName: string;
  reelId: string;
}) {
  return safeJson<{
    ok: boolean;
    backgroundUrl: string;
    fileName: string;
    kind: 'video' | 'image';
    sizeBytes: number;
  }>('/api/media/upload-bg', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function apiRenderVideo(payload: {
  reel: Reel;
  account: InstagramAccount;
  resolution: '1080x1920' | '720x1280';
  includeVoiceover: boolean;
  includeAmbientMusic: boolean;
  useSavedVoiceover?: boolean;
  existingVoiceUrl?: string | null;
  templateId?: string;
  useStockBackground?: boolean;
  stockClipUrl?: string | null;
  stockQuery?: string | null;
  backgroundMediaUrl?: string | null;
  backgroundKind?: 'video' | 'image' | null;
  voiceConfig?: {
    voice?: string;
    speed?: number;
    pitch?: number;
    musicMood?: string;
    preferredEngine?: 'auto' | 'gtts' | 'edge' | 'espeak';
  };
}) {
  return safeJson<{
    ok: boolean;
    videoUrl: string;
    thumbnailUrl: string;
    srtUrl: string;
    voiceoverUrl: string | null;
    hasVoiceover: boolean;
    hasAmbientMusic: boolean;
    voiceEngine?: string;
    voiceError?: string | null;
    templateUsed?: string;
    musicMood?: string;
    backgroundUsed?: string;
    backgroundNote?: string | null;
    srtContent: string;
    durationSec: number;
    resolution: string;
    fps?: number;
    sizeBytes: number;
    engine: string;
  }>('/api/videos/render', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function apiSaveReel(reel: Reel) {
  return safeJson<{ reel: Reel }>('/api/reels', {
    method: 'POST',
    body: JSON.stringify(reel),
  });
}

export async function apiSaveAccount(account: InstagramAccount) {
  return safeJson<{ account: InstagramAccount }>('/api/accounts', {
    method: 'POST',
    body: JSON.stringify(account),
  });
}

export async function apiRecordDecision(payload: {
  reelId: string;
  decision: 'approve' | 'reject' | 'save_draft' | 'request_review';
  actor: string;
  note?: string;
  reelSnapshot?: Reel;
}) {
  return safeJson<{ ok: boolean; reel: Reel }>(`/api/reels/${encodeURIComponent(payload.reelId)}/decision`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function apiPublishReel(reelId: string, publicVideoUrl?: string) {
  return safeJson<{ ok: boolean; reel: Reel; result?: unknown }>(`/api/reels/${encodeURIComponent(reelId)}/publish`, {
    method: 'POST',
    body: JSON.stringify({ publicVideoUrl }),
  });
}

export async function apiGetMetaOAuthUrl(accountId: string) {
  return safeJson<{ ok: boolean; url: string }>(`/api/instagram/oauth/url?accountId=${encodeURIComponent(accountId)}`);
}
