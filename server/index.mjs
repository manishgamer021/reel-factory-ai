import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { readDb, writeDb, assertApprovedForPublish } from './store.mjs';
import { generateIdeas, generateReelDraft, buildQualityScore, fingerprint } from './aiEngine.mjs';
import { checkTtsAvailable, synthesizeVoiceover, saveUploadedVoice } from './voiceEngine.mjs';
import { checkFfmpegAvailable, renderReelVideo, buildSrt } from './videoEngine.mjs';
import {
  getStockConfig,
  searchStockVideos,
  downloadStockClipToFile,
  saveUploadedBackground,
} from './stockMedia.mjs';
import { getMetaConfig, buildOAuthUrl, exchangeCodeForToken, publishReelContainer } from './instagramClient.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');
const MEDIA_ROOT = path.join(PROJECT_ROOT, 'media');
const DIST_DIR = path.join(PROJECT_ROOT, 'dist');

const app = express();
app.use(cors());
app.use(express.json({ limit: '22mb' }));
app.use('/media', express.static(MEDIA_ROOT));

// Keep OAuth CSRF states in memory
const oauthStates = new Map();

// Prevent concurrent FFmpeg renders from causing OOM on 512 MB free-tier containers
let renderInProgress = false;

// ---- Lightweight Health Check (Zero subprocess overhead for Render/uptime checks) ----
app.get('/health', (_req, res) => {
  res.status(200).json({
    ok: true,
    service: 'reel-factory-ai',
    uptimeSec: Math.round(process.uptime()),
  });
});

// ---- System Status & Capabilities ----
app.get('/api/status', async (_req, res) => {
  const [ffmpeg, tts] = await Promise.all([checkFfmpegAvailable(), checkTtsAvailable()]);
  const meta = getMetaConfig();
  const supabaseKeyPresent = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY);
  const supabaseConfigured = Boolean(process.env.SUPABASE_URL && supabaseKeyPresent);
  res.json({
    ok: true,
    zeroBudgetMode: true,
    aiEngine: process.env.GEMINI_API_KEY ? 'gemini_free' : 'local_free',
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    geminiModel: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
    ffmpeg,
    tts,
    meta,
    stockMedia: getStockConfig(),
    supabaseConfigured,
    storageBackend: supabaseConfigured ? 'supabase' : 'local_json',
    approvalGateEnforced: true,
    renderBusy: renderInProgress,
  });
});

// ---- Accounts ----
app.get('/api/accounts', async (_req, res) => {
  const db = await readDb();
  res.json({ accounts: db.accounts });
});

app.post('/api/accounts', async (req, res) => {
  const db = await readDb();
  const body = req.body || {};
  if (!body.name || !body.username || !body.niche) {
    return res.status(400).json({ error: 'name, username, and niche are required.' });
  }
  const account = {
    id: body.id || `acc_${crypto.randomUUID().slice(0, 8)}`,
    name: String(body.name).trim(),
    username: String(body.username).startsWith('@') ? String(body.username).trim() : `@${String(body.username).trim()}`,
    niche: String(body.niche).trim(),
    brandIdentity: String(body.brandIdentity || ''),
    primaryColor: String(body.primaryColor || '#f59e0b'),
    secondaryColor: String(body.secondaryColor || '#0d1117'),
    accentColor: String(body.accentColor || '#10b981'),
    contentTone: String(body.contentTone || 'Crisp & Educational'),
    postingDays: Array.isArray(body.postingDays) ? body.postingDays : ['Mon', 'Wed', 'Fri'],
    postingTime: String(body.postingTime || '19:00'),
    timezone: String(body.timezone || 'Asia/Kolkata'),
    targetAudience: String(body.targetAudience || ''),
    metaConnected: false,
    isDemo: false,
  };
  const existingIdx = db.accounts.findIndex((a) => a.id === account.id);
  if (existingIdx >= 0) db.accounts[existingIdx] = { ...db.accounts[existingIdx], ...account };
  else db.accounts.push(account);
  await writeDb(db);
  res.status(existingIdx >= 0 ? 200 : 201).json({ account });
});

// ---- Reels CRUD & Sync ----
app.get('/api/reels', async (req, res) => {
  const db = await readDb();
  const { accountId, approvalStatus } = req.query;
  let reels = db.reels;
  if (accountId && accountId !== 'all') reels = reels.filter((r) => r.accountId === accountId);
  if (approvalStatus) reels = reels.filter((r) => r.approvalStatus === approvalStatus);
  res.json({ reels });
});

app.post('/api/reels', async (req, res) => {
  const db = await readDb();
  const body = req.body || {};
  if (!body.accountId || !body.title) {
    return res.status(400).json({ error: 'accountId and title are required.' });
  }
  const existing = db.reels.find((r) => r.id === body.id);
  const { score, notes } = buildQualityScore({
    hook: body.hook,
    scriptBody: body.scriptBody,
    caption: body.caption,
    hashtags: body.hashtags,
    cta: body.cta,
    scenes: body.scenes,
  });

  // Never allow client POST to silently mark a new Reel as approved without explicit approval endpoint
  const safeApprovalStatus = existing ? existing.approvalStatus : (body.approvalStatus === 'draft' ? 'draft' : 'pending_review');
  const reel = {
    id: body.id || `reel_${crypto.randomUUID().slice(0, 8)}`,
    accountId: body.accountId,
    ideaId: body.ideaId || null,
    title: String(body.title),
    format: String(body.format || 'Educational'),
    hook: String(body.hook || ''),
    scriptBody: String(body.scriptBody || ''),
    scenes: Array.isArray(body.scenes) ? body.scenes : [],
    caption: String(body.caption || ''),
    hashtags: Array.isArray(body.hashtags) ? body.hashtags : [],
    cta: String(body.cta || ''),
    factChecks: Array.isArray(body.factChecks) ? body.factChecks : [],
    qualityScore: score,
    qualityNotes: notes,
    templateId: String(body.templateId || 'kinetic-obsidian'),
    voiceoverConfig: body.voiceoverConfig || { voice: 'en-us', speed: 158, pitch: 46 },
    voiceoverUrl: body.voiceoverUrl ?? existing?.voiceoverUrl ?? null,
    videoUrl: body.videoUrl ?? existing?.videoUrl ?? null,
    thumbnailUrl: body.thumbnailUrl ?? existing?.thumbnailUrl ?? null,
    srtContent: body.srtContent ?? existing?.srtContent ?? buildSrt(body.scenes || []),
    scheduledFor: body.scheduledFor ?? existing?.scheduledFor ?? null,
    approvalStatus: safeApprovalStatus,
    approvedAt: existing?.approvedAt ?? null,
    approvedBy: existing?.approvedBy ?? null,
    publishStatus: safeApprovalStatus === 'approved' ? (existing?.publishStatus || 'queued') : 'blocked_unapproved',
    engineSource: body.engineSource || 'local_free',
    isDemo: Boolean(body.isDemo),
    createdAt: existing?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  if (existing) {
    const idx = db.reels.findIndex((r) => r.id === existing.id);
    db.reels[idx] = reel;
  } else {
    db.reels.unshift(reel);
  }
  await writeDb(db);
  res.status(existing ? 200 : 201).json({ reel });
});

// ---- AI Content Engine ----
app.post('/api/ai/ideas', async (req, res) => {
  try {
    const db = await readDb();
    const { accountId, format = 'Educational', count = 5, existingFingerprints = [] } = req.body || {};
    const account = db.accounts.find((a) => a.id === accountId) || db.accounts[0];
    if (!account) return res.status(404).json({ error: 'Account not found.' });
    const result = await generateIdeas({
      account,
      format,
      count: Math.max(1, Math.min(10, Number(count) || 5)),
      existingFingerprints,
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/ai/generate-draft', async (req, res) => {
  try {
    const db = await readDb();
    const { accountId, topic, hook, format = 'Educational', autoSaveForReview = false } = req.body || {};
    const account = db.accounts.find((a) => a.id === accountId) || db.accounts[0];
    if (!account) return res.status(404).json({ error: 'Account not found.' });
    const draft = await generateReelDraft({ account, topic, hook, format });

    if (autoSaveForReview) {
      const reel = {
        id: `reel_${crypto.randomUUID().slice(0, 8)}`,
        accountId: account.id,
        ...draft,
        templateId: 'kinetic-obsidian',
        voiceoverConfig: { voice: 'en-us', speed: 158, pitch: 46 },
        voiceoverUrl: null,
        videoUrl: null,
        thumbnailUrl: null,
        srtContent: buildSrt(draft.scenes),
        scheduledFor: new Date(Date.now() + 86400000).toISOString(),
        approvalStatus: 'pending_review',
        approvedAt: null,
        approvedBy: null,
        publishStatus: 'blocked_unapproved',
        isDemo: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      db.reels.unshift(reel);
      await writeDb(db);
      return res.json({ draft, reel, fingerprint: fingerprint(draft.title) });
    }
    res.json({ draft, fingerprint: fingerprint(draft.title) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---- Voiceover Studio (gTTS + edge-tts + espeak-ng Free Waterfall + Upload) ----
app.post('/api/voice/synthesize', async (req, res) => {
  try {
    const { text, voice = 'en-IN-PrabhatNeural', speed = 158, pitch = 46, reelId = 'preview', preferredEngine = 'auto' } = req.body || {};
    const audioDir = path.join(MEDIA_ROOT, 'audio');
    const fileBase = `${String(reelId).replace(/[^a-zA-Z0-9_-]/g, '')}_${Date.now()}`;
    const result = await synthesizeVoiceover({ text, outDir: audioDir, fileBase, voice, speed, pitch, preferredEngine });
    res.json({
      ok: true,
      audioUrl: `/media/audio/${result.fileName}`,
      sizeBytes: result.sizeBytes,
      engine: result.engine,
    });
  } catch (err) {
    res.status(503).json({
      ok: false,
      error: err.message,
      fallback: 'Use browser Web Speech API voice preview on Android.',
    });
  }
});

app.post('/api/voice/upload', async (req, res) => {
  try {
    const { base64Data, originalName = 'upload.mp3', reelId = 'custom' } = req.body || {};
    if (!base64Data) return res.status(400).json({ ok: false, error: 'Audio file data is required.' });
    const audioDir = path.join(MEDIA_ROOT, 'audio');
    const fileBase = `${String(reelId).replace(/[^a-zA-Z0-9_-]/g, '')}_up_${Date.now()}`;
    const result = await saveUploadedVoice({ base64Data, originalName, outDir: audioDir, fileBase });
    res.json({
      ok: true,
      audioUrl: `/media/audio/${result.fileName}`,
      sizeBytes: result.sizeBytes,
      engine: result.engine,
    });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

// ---- Stock Video B-Roll & Custom Background Upload (Pixabay / Pexels / User Upload) ----
app.get('/api/media/stock', async (req, res) => {
  try {
    const q = String(req.query.q || '');
    const niche = String(req.query.niche || '');
    const title = String(req.query.title || '');
    const count = Number(req.query.count) || 6;
    const result = await searchStockVideos({ query: q, niche, title, count });
    res.json(result);
  } catch (err) {
    res.status(500).json({ configured: getStockConfig().configured, clips: [], error: err.message });
  }
});

app.post('/api/media/upload-bg', async (req, res) => {
  try {
    const { base64Data, originalName = 'bg.mp4', reelId = 'custom' } = req.body || {};
    if (!base64Data) return res.status(400).json({ ok: false, error: 'Background file data is required.' });
    const bgDir = path.join(MEDIA_ROOT, 'backgrounds');
    const fileBase = `${String(reelId).replace(/[^a-zA-Z0-9_-]/g, '')}_bg_${Date.now()}`;
    const result = await saveUploadedBackground({ base64Data, originalName, bgDir, fileBase });
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

// ---- Video Production (Real FFmpeg Studio v3 30fps MP4 + B-Roll + Thumbnail + SRT) ----
app.post('/api/videos/render', async (req, res) => {
  if (renderInProgress) {
    return res.status(429).json({
      ok: false,
      error: 'Another video render is currently in progress. Wait for it to finish (keeps 512 MB free-tier RAM safe).',
    });
  }
  renderInProgress = true;
  let tempStockFile = null;
  try {
    const db = await readDb();
    const {
      reel: reelPayload,
      account: accountPayload,
      resolution = '720x1280',
      includeVoiceover = true,
      includeAmbientMusic = true,
      useSavedVoiceover = false,
      existingVoiceUrl = null,
      templateId = null,
      voiceConfig = {},
      useStockBackground = false,
      stockClipUrl = null,
      stockQuery = null,
      backgroundMediaUrl = null,
      backgroundKind = null,
    } = req.body || {};
    const reel = reelPayload || db.reels.find((r) => r.id === req.body?.reelId);
    if (!reel) return res.status(400).json({ error: 'Reel data is required to render.' });
    const account = accountPayload || db.accounts.find((a) => a.id === reel.accountId) || { name: 'Reel Factory', username: '@reelfactory', primaryColor: '#f59e0b', secondaryColor: '#0b0e14', accentColor: '#10b981' };

    // Resolve background media (Priority: uploaded local bg -> selected stock clip -> auto stock search -> studio template)
    let resolvedBgPath = null;
    let resolvedBgKind = null;
    let resolvedBgSource = null;
    let backgroundNote = null;

    if (backgroundMediaUrl && String(backgroundMediaUrl).startsWith('/media/backgrounds/')) {
      const safeName = path.basename(String(backgroundMediaUrl));
      const candidate = path.join(MEDIA_ROOT, 'backgrounds', safeName);
      try {
        await fs.access(candidate);
        resolvedBgPath = candidate;
        const isImg = /\.(jpg|jpeg|png|webp)$/i.test(safeName);
        resolvedBgKind = backgroundKind || (isImg ? 'image' : 'video');
        resolvedBgSource = resolvedBgKind === 'image' ? 'uploaded-photo' : 'uploaded-video';
      } catch {
        backgroundNote = 'Uploaded background file was not found (Render free tier resets disk on sleep) — used animated gradient.';
      }
    } else if (stockClipUrl) {
      const tmpBgDir = path.join(MEDIA_ROOT, 'backgrounds');
      await fs.mkdir(tmpBgDir, { recursive: true });
      tempStockFile = path.join(tmpBgDir, `tmp_stock_${Date.now()}.mp4`);
      try {
        await downloadStockClipToFile(stockClipUrl, tempStockFile);
        resolvedBgPath = tempStockFile;
        resolvedBgKind = 'video';
        resolvedBgSource = stockClipUrl.includes('pexels') ? 'pexels-stock' : 'pixabay-stock';
      } catch (err) {
        backgroundNote = `Selected clip failed (${err.message}) — used animated gradient.`;
        console.warn('[Stock] Selected clip download failed:', err.message);
        await fs.rm(tempStockFile, { force: true }).catch(() => {});
        tempStockFile = null;
      }
    } else if (useStockBackground) {
      if (!getStockConfig().configured) {
        backgroundNote = 'No PIXABAY_API_KEY / PEXELS_API_KEY detected on server — used animated gradient.';
      } else {
        try {
          const search = await searchStockVideos({
            query: stockQuery || '',
            niche: account.niche || '',
            title: reel.title || '',
            count: 5,
          });
          const clip = search.clips?.[0];
          if (clip?.videoUrl) {
            const tmpBgDir = path.join(MEDIA_ROOT, 'backgrounds');
            await fs.mkdir(tmpBgDir, { recursive: true });
            tempStockFile = path.join(tmpBgDir, `tmp_auto_${Date.now()}.mp4`);
            await downloadStockClipToFile(clip.videoUrl, tempStockFile);
            resolvedBgPath = tempStockFile;
            resolvedBgKind = 'video';
            resolvedBgSource = `${clip.provider}-auto`;
            console.log(`[Stock] Loaded ${clip.provider} clip (${clip.title}) for query "${search.query}"`);
          } else {
            backgroundNote = search.errors?.length
              ? `Stock API error (${search.errors[0]}) — used animated gradient.`
              : `No stock clip returned for "${search.query}" — used animated gradient.`;
            console.warn('[Stock]', backgroundNote);
          }
        } catch (err) {
          backgroundNote = `Auto stock fetch failed (${err.message}) — used animated gradient.`;
          console.warn('[Stock] Auto stock fetch failed:', err.message);
          if (tempStockFile) {
            await fs.rm(tempStockFile, { force: true }).catch(() => {});
            tempStockFile = null;
          }
        }
      }
    }

    const rendered = await renderReelVideo({
      reel,
      account,
      mediaRoot: MEDIA_ROOT,
      resolution,
      includeVoiceover,
      includeAmbientMusic,
      useSavedVoiceover,
      existingVoiceUrl: existingVoiceUrl || reel.voiceoverUrl || null,
      templateId: templateId || reel.templateId || 'kinetic-obsidian',
      voiceConfig,
      backgroundMediaPath: resolvedBgPath,
      backgroundKind: resolvedBgKind,
      backgroundSource: resolvedBgSource,
    });

    // Save asset URLs back to DB if reel exists
    const idx = db.reels.findIndex((r) => r.id === reel.id);
    if (idx >= 0) {
      db.reels[idx] = {
        ...db.reels[idx],
        videoUrl: rendered.videoUrl,
        thumbnailUrl: rendered.thumbnailUrl,
        voiceoverUrl: rendered.voiceoverUrl || db.reels[idx].voiceoverUrl,
        srtContent: rendered.srtContent,
        updatedAt: new Date().toISOString(),
      };
      await writeDb(db);
    }
    res.json({ ok: true, ...rendered, backgroundNote });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  } finally {
    if (tempStockFile) {
      await fs.rm(tempStockFile, { force: true }).catch(() => {});
    }
    renderInProgress = false;
  }
});

// ---- MANDATORY HUMAN APPROVAL ENDPOINTS ----
app.post('/api/reels/:id/decision', async (req, res) => {
  const db = await readDb();
  const { decision, actor = 'owner', note = '', reelSnapshot } = req.body || {};
  const allowed = ['approve', 'reject', 'save_draft', 'request_review'];
  if (!allowed.includes(decision)) {
    return res.status(400).json({ error: `decision must be one of ${allowed.join(', ')}` });
  }

  let idx = db.reels.findIndex((r) => r.id === req.params.id);
  if (idx < 0 && reelSnapshot) {
    // Allow first-time sync of a locally created reel strictly before recording decision
    db.reels.unshift({
      ...reelSnapshot,
      id: req.params.id,
      approvalStatus: 'pending_review',
      approvedAt: null,
      approvedBy: null,
      publishStatus: 'blocked_unapproved',
    });
    idx = 0;
  }
  if (idx < 0) return res.status(404).json({ error: 'Reel not found on backend.' });

  const now = new Date().toISOString();
  const current = db.reels[idx];

  if (decision === 'approve') {
    db.reels[idx] = {
      ...current,
      approvalStatus: 'approved',
      approvedAt: now,
      approvedBy: String(actor || 'owner'),
      rejectionReason: null,
      publishStatus: 'queued',
      updatedAt: now,
    };
  } else if (decision === 'reject') {
    db.reels[idx] = {
      ...current,
      approvalStatus: 'rejected',
      approvedAt: null,
      approvedBy: null,
      rejectionReason: String(note || 'Rejected in Approval Center'),
      publishStatus: 'blocked_unapproved',
      updatedAt: now,
    };
  } else if (decision === 'save_draft') {
    db.reels[idx] = {
      ...current,
      approvalStatus: 'draft',
      approvedAt: null,
      approvedBy: null,
      publishStatus: 'blocked_unapproved',
      updatedAt: now,
    };
  } else {
    db.reels[idx] = {
      ...current,
      approvalStatus: 'pending_review',
      approvedAt: null,
      approvedBy: null,
      publishStatus: 'blocked_unapproved',
      updatedAt: now,
    };
  }

  db.auditLog.unshift({
    id: `aud_${crypto.randomUUID().slice(0, 8)}`,
    reelId: req.params.id,
    action: decision,
    actor: String(actor),
    note: String(note),
    createdAt: now,
  });
  await writeDb(db);
  res.json({ ok: true, reel: db.reels[idx], auditEntry: db.auditLog[0] });
});

app.get('/api/audit', async (_req, res) => {
  const db = await readDb();
  res.json({ auditLog: db.auditLog.slice(0, 100) });
});

// ---- HARD BACKEND-ENFORCED PUBLISHING GATE ----
app.post('/api/reels/:id/publish', async (req, res) => {
  const db = await readDb();
  const reel = db.reels.find((r) => r.id === req.params.id);
  const gate = assertApprovedForPublish(reel);

  if (!gate.ok) {
    db.auditLog.unshift({
      id: `aud_${crypto.randomUUID().slice(0, 8)}`,
      reelId: req.params.id,
      action: 'publish_blocked',
      actor: 'backend_approval_gate',
      note: gate.reason,
      createdAt: new Date().toISOString(),
    });
    await writeDb(db);
    return res.status(403).json({ ok: false, error: gate.reason, blockedByApprovalGate: true });
  }

  const meta = getMetaConfig();
  if (!meta.configured) {
    return res.status(412).json({
      ok: false,
      error: 'Official Meta Instagram Graph API credentials are not configured yet. Publishing remains safely disabled — use Manual Android Publishing or follow docs/META_INSTAGRAM_SETUP.md.',
      manualPublishingAvailable: true,
    });
  }

  const tokenRecord = db.metaTokens[reel.accountId];
  if (!tokenRecord?.accessToken || !tokenRecord?.igUserId) {
    return res.status(412).json({
      ok: false,
      error: 'This Instagram account is not connected via official Meta OAuth yet.',
      manualPublishingAvailable: true,
    });
  }

  try {
    const publicBase = process.env.PUBLIC_BASE_URL || '';
    const publicVideoUrl = req.body?.publicVideoUrl || (reel.videoUrl && publicBase.startsWith('https://') ? `${publicBase}${reel.videoUrl}` : '');
    const result = await publishReelContainer({
      igUserId: tokenRecord.igUserId,
      accessToken: tokenRecord.accessToken,
      publicVideoUrl,
      caption: reel.caption,
    });

    const idx = db.reels.findIndex((r) => r.id === reel.id);
    db.reels[idx] = {
      ...reel,
      publishStatus: result.status,
      approvalStatus: result.status === 'published' ? 'published' : 'approved',
      igContainerId: result.containerId,
      igMediaId: result.mediaId,
      publishedAt: result.status === 'published' ? new Date().toISOString() : null,
      publishError: null,
      updatedAt: new Date().toISOString(),
    };
    db.auditLog.unshift({
      id: `aud_${crypto.randomUUID().slice(0, 8)}`,
      reelId: reel.id,
      action: 'publish_success',
      actor: 'meta_graph_api',
      note: `Container ${result.containerId} -> ${result.status}`,
      createdAt: new Date().toISOString(),
    });
    await writeDb(db);
    res.json({ ok: true, reel: db.reels[idx], result });
  } catch (err) {
    const idx = db.reels.findIndex((r) => r.id === reel.id);
    db.reels[idx] = { ...reel, publishStatus: 'failed', publishError: err.message, updatedAt: new Date().toISOString() };
    db.auditLog.unshift({
      id: `aud_${crypto.randomUUID().slice(0, 8)}`,
      reelId: reel.id,
      action: 'publish_failed',
      actor: 'meta_graph_api',
      note: err.message,
      createdAt: new Date().toISOString(),
    });
    await writeDb(db);
    res.status(502).json({ ok: false, error: err.message });
  }
});

// ---- Official Meta OAuth Endpoints ----
app.get('/api/instagram/oauth/url', (req, res) => {
  try {
    const accountId = String(req.query.accountId || '');
    const state = crypto.randomBytes(16).toString('hex');
    oauthStates.set(state, { accountId, createdAt: Date.now() });
    const url = buildOAuthUrl(state);
    res.json({ ok: true, url });
  } catch (err) {
    res.status(412).json({ ok: false, error: err.message });
  }
});

app.get('/api/instagram/callback', async (req, res) => {
  const { code, state } = req.query;
  const saved = oauthStates.get(String(state || ''));
  if (!code || !saved) {
    return res.status(400).send('Invalid or expired OAuth state. Close this tab and retry from Settings.');
  }
  oauthStates.delete(String(state));
  try {
    const token = await exchangeCodeForToken(String(code));
    const db = await readDb();
    db.metaTokens[saved.accountId] = {
      accessToken: token.accessToken,
      expiresIn: token.expiresIn,
      connectedAt: new Date().toISOString(),
      igUserId: null, // Populate after Page -> IG Business lookup
    };
    const idx = db.accounts.findIndex((a) => a.id === saved.accountId);
    if (idx >= 0) db.accounts[idx].metaConnected = true;
    await writeDb(db);
    res.send('<html><body style="background:#090b0e;color:#f8fafc;font-family:sans-serif;padding:40px;text-align:center;"><h2>Connected via Official Meta OAuth</h2><p>You can close this tab and return to Reel Factory AI on your Android phone.</p></body></html>');
  } catch (err) {
    res.status(500).send(`OAuth failed: ${err.message}`);
  }
});

// Serve built frontend in production (initialized once at startup)
const staticMiddleware = express.static(DIST_DIR);
app.use(async (req, res, next) => {
  if (req.method !== 'GET' || req.path === '/health' || req.path.startsWith('/api') || req.path.startsWith('/media')) {
    return next();
  }
  try {
    await fs.access(path.join(DIST_DIR, 'index.html'));
    staticMiddleware(req, res, () => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  } catch {
    next();
  }
});

const PORT = Number(process.env.PORT) || 3001;
const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`[REEL FACTORY AI] Listening on 0.0.0.0:${PORT}`);
  console.log(`[REEL FACTORY AI] Approval Gate: STRICTLY ENFORCED (HTTP 403 unless explicitly approved)`);
});

function gracefulShutdown(signal) {
  console.log(`[REEL FACTORY AI] Received ${signal} — shutting down cleanly.`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 5000).unref();
}
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
