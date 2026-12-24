import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = path.join(__dirname, 'data');
export const DB_PATH = path.join(DATA_DIR, 'db.json');

const SEED_ACCOUNTS = [
  {
    id: 'acc_luxury',
    name: 'Luxury Lifestyle',
    username: '@velvet.horizons',
    niche: 'Luxury Lifestyle',
    brandIdentity: 'Quiet luxury, architectural minimalism, timeless craftsmanship',
    primaryColor: '#d4a853',
    secondaryColor: '#0e1116',
    accentColor: '#f3d28f',
    contentTone: 'Calm, refined, aspirational editorial',
    postingDays: ['Mon', 'Wed', 'Fri', 'Sun'],
    postingTime: '20:30',
    timezone: 'Asia/Kolkata',
    targetAudience: 'Aspirational professionals & design enthusiasts (22–40)',
    metaConnected: false,
    isDemo: true,
  },
  {
    id: 'acc_motivation',
    name: 'Motivation',
    username: '@iron.mindset.daily',
    niche: 'Motivation',
    brandIdentity: 'Raw stoic discipline, high-contrast typography, zero fluff',
    primaryColor: '#f59e0b',
    secondaryColor: '#0c0f14',
    accentColor: '#fbbf24',
    contentTone: 'Direct, grounded, energizing',
    postingDays: ['Mon', 'Tue', 'Thu', 'Sat'],
    postingTime: '07:00',
    timezone: 'Asia/Kolkata',
    targetAudience: 'Students, builders & gym-goers chasing consistency',
    metaConnected: false,
    isDemo: true,
  },
  {
    id: 'acc_ai',
    name: 'AI and Technology',
    username: '@silicon.pulse.ai',
    niche: 'AI and Technology',
    brandIdentity: 'Crisp terminal-meets-editorial explainers for everyday users',
    primaryColor: '#38bdf8',
    secondaryColor: '#09111a',
    accentColor: '#10b981',
    contentTone: 'Sharp, clear, zero-hype technical',
    postingDays: ['Mon', 'Wed', 'Thu', 'Sat'],
    postingTime: '19:00',
    timezone: 'Asia/Kolkata',
    targetAudience: 'Creators, students & curious tech adopters',
    metaConnected: false,
    isDemo: true,
  },
  {
    id: 'acc_finance',
    name: 'Business and Finance',
    username: '@capital.compass',
    niche: 'Business and Finance',
    brandIdentity: 'Practical unit economics, clean charts, solo-founder realism',
    primaryColor: '#10b981',
    secondaryColor: '#091311',
    accentColor: '#34d399',
    contentTone: 'Pragmatic, sharp, numbers-first',
    postingDays: ['Tue', 'Thu', 'Fri', 'Sun'],
    postingTime: '18:30',
    timezone: 'Asia/Kolkata',
    targetAudience: 'Young earners, freelancers & small business owners',
    metaConnected: false,
    isDemo: true,
  },
  {
    id: 'acc_facts',
    name: 'Facts and Knowledge',
    username: '@curious.atlas',
    niche: 'Facts and Knowledge',
    brandIdentity: 'Documentary curiosity, clean spatial diagrams, verified wonder',
    primaryColor: '#60a5fa',
    secondaryColor: '#0b1220',
    accentColor: '#38bdf8',
    contentTone: 'Vivid, authoritative, documentary',
    postingDays: ['Mon', 'Wed', 'Fri', 'Sat'],
    postingTime: '21:00',
    timezone: 'Asia/Kolkata',
    targetAudience: 'Lifelong learners & curious scrollers',
    metaConnected: false,
    isDemo: true,
  },
];

function createDefaultDb() {
  const now = new Date();
  const tomorrow = new Date(now.getTime() + 86400000).toISOString();
  return {
    accounts: SEED_ACCOUNTS,
    reels: [
      {
        id: 'reel_seed_ai_1',
        accountId: 'acc_ai',
        title: 'How Open-Source AI Agents Automate Workflows for ₹0',
        format: 'Educational',
        hook: 'Stop paying for software that open-source already solved.',
        scriptBody: 'Stop paying for software that open-source already solved. Most people use AI like a simple search bar. Instead, combine a free model, a scheduler, and human approval to turn one 5-minute check into a daily content studio. Save this workflow before your next build.',
        scenes: [
          { id: 's1', label: 'HOOK', durationSec: 4, narration: 'Stop paying for software that open-source already solved.', visualPrompt: 'Crisp terminal headline reveal', captionText: 'Stop paying for what open-source solved.' },
          { id: 's2', label: 'SHIFT', durationSec: 6, narration: 'Most people use AI like a search bar instead of a repeatable system.', visualPrompt: 'Minimal split card comparison', captionText: 'Search bar vs. repeatable pipeline' },
          { id: 's3', label: 'BLUEPRINT', durationSec: 7, narration: 'Pair a free model, FFmpeg rendering, and human approval into one dashboard.', visualPrompt: 'Three clean nodes linking together', captionText: 'Free AI -> FFmpeg -> Human Approval' },
          { id: 's4', label: 'CTA', durationSec: 4, narration: 'Save this breakdown for your next zero-budget project.', visualPrompt: 'Branded @silicon.pulse.ai outro', captionText: 'Save this · @silicon.pulse.ai' },
        ],
        caption: 'Stop paying for software that open-source already solved.\n\nA ₹0 stack can research, draft, voice, render, and queue your Reels while keeping you in full approval control.\n\n#AITools #OpenSourceAI #AutomationTips #TechExplained',
        hashtags: ['#AITools', '#OpenSourceAI', '#AutomationTips', '#TechExplained', '#FutureTech'],
        cta: 'Save this breakdown for your next zero-budget project.',
        factChecks: [
          { id: 'fc1', claim: 'FFmpeg and espeak-ng are free open-source tools', status: 'verified', note: 'Released under LGPL/GPL open-source licenses.' },
        ],
        qualityScore: 92,
        qualityNotes: ['Strong 2-second hook and clear 4-scene structure.'],
        templateId: 'kinetic-obsidian',
        voiceoverConfig: { voice: 'en-us', speed: 158, pitch: 46 },
        scheduledFor: tomorrow,
        approvalStatus: 'pending_review',
        approvedAt: null,
        approvedBy: null,
        publishStatus: 'blocked_unapproved',
        engineSource: 'local_free',
        isDemo: true,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      },
    ],
    auditLog: [],
    metaTokens: {},
    analytics: [],
  };
}

function getSupabaseStateConfig() {
  const url = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || '';
  return url && key ? { url, key } : null;
}

async function readSupabaseDb(cfg) {
  const res = await fetch(
    `${cfg.url}/rest/v1/reel_factory_state?id=eq.default&select=data`,
    {
      headers: {
        apikey: cfg.key,
        Authorization: `Bearer ${cfg.key}`,
      },
    }
  );
  if (!res.ok) throw new Error(`Supabase read HTTP ${res.status}`);
  const rows = await res.json();
  if (Array.isArray(rows) && rows[0]?.data) return rows[0].data;
  return null;
}

async function writeSupabaseDb(cfg, db) {
  const res = await fetch(`${cfg.url}/rest/v1/reel_factory_state`, {
    method: 'POST',
    headers: {
      apikey: cfg.key,
      Authorization: `Bearer ${cfg.key}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify({
      id: 'default',
      data: db,
      updated_at: new Date().toISOString(),
    }),
  });
  if (!res.ok) throw new Error(`Supabase write HTTP ${res.status}`);
}

export async function readDb() {
  const sb = getSupabaseStateConfig();
  if (sb) {
    try {
      const remote = await readSupabaseDb(sb);
      if (remote && Array.isArray(remote.accounts)) return remote;
      const fresh = createDefaultDb();
      await writeSupabaseDb(sb, fresh).catch(() => {});
      return fresh;
    } catch (err) {
      console.warn('[Store] Supabase read failed, falling back to local db.json:', err.message);
    }
  }
  try {
    const raw = await fs.readFile(DB_PATH, 'utf8');
    return JSON.parse(raw);
  } catch {
    const fresh = createDefaultDb();
    await writeDb(fresh);
    return fresh;
  }
}

export async function writeDb(db) {
  const sb = getSupabaseStateConfig();
  if (sb) {
    try {
      await writeSupabaseDb(sb, db);
    } catch (err) {
      console.warn('[Store] Supabase write failed, saving to local db.json fallback:', err.message);
    }
  }
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${DB_PATH}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(db, null, 2), 'utf8');
  await fs.rename(tmp, DB_PATH);
}

export function assertApprovedForPublish(reel) {
  if (!reel) return { ok: false, reason: 'Reel not found on backend.' };
  if (reel.approvalStatus !== 'approved' || !reel.approvedAt || !reel.approvedBy) {
    return {
      ok: false,
      reason: 'BLOCKED BY APPROVAL GATE: Explicit human approval (approvedStatus=approved, approvedAt, approvedBy) is required before publishing.',
    };
  }
  return { ok: true };
}
