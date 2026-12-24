-- ==============================================================================
-- REEL FACTORY AI — Supabase Free Tier PostgreSQL Schema
-- Run this in Supabase SQL Editor (https://supabase.com/dashboard -> SQL Editor)
-- Designed for ₹0 free tier with strict row-level integrity & approval gate.
-- ==============================================================================

create extension if not exists "pgcrypto";

-- 1. Instagram Accounts (isolated brand workspaces)
create table if not exists public.instagram_accounts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete cascade,
  name text not null,
  username text not null unique,
  niche text not null,
  brand_identity text not null default '',
  primary_color text not null default '#f59e0b',
  secondary_color text not null default '#111827',
  accent_color text not null default '#10b981',
  content_tone text not null default 'Crisp & Educational',
  posting_days text[] not null default array['Mon','Wed','Fri'],
  posting_time text not null default '19:00',
  timezone text not null default 'Asia/Kolkata',
  target_audience text not null default '',
  ig_business_id text,
  meta_connected boolean not null default false,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Research Topics (saved insights per niche)
create table if not exists public.research_topics (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.instagram_accounts(id) on delete cascade,
  title text not null,
  angle text not null,
  source_note text not null default 'Free local research',
  audience_pain text not null default '',
  trend_score integer not null default 75 check (trend_score between 1 and 100),
  format text not null default 'Educational',
  saved_to_ideas boolean not null default false,
  created_at timestamptz not null default now()
);

-- 3. Content Ideas (deduplicated against existing headlines per account)
create table if not exists public.reel_ideas (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.instagram_accounts(id) on delete cascade,
  topic text not null,
  hook text not null,
  format text not null check (format in ('Educational','Motivational','Storytelling','Listicles','Facts','Cinematic','News explainers')),
  angle text not null default '',
  cta text not null default '',
  status text not null default 'new' check (status in ('new','scripted','archived')),
  engine_source text not null default 'local_free',
  fingerprint text not null,
  created_at timestamptz not null default now(),
  unique(account_id, fingerprint)
);

-- 4. Reels (Full lifecycle from Draft -> Production -> Mandatory Approval -> Queue -> Published)
create table if not exists public.reels (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.instagram_accounts(id) on delete cascade,
  idea_id uuid references public.reel_ideas(id) on delete set null,
  title text not null,
  format text not null,
  hook text not null,
  script_body text not null,
  scenes jsonb not null default '[]'::jsonb,
  caption text not null default '',
  hashtags text[] not null default '{}',
  cta text not null default '',
  fact_checks jsonb not null default '[]'::jsonb,
  quality_score integer not null default 0 check (quality_score between 0 and 100),
  quality_notes text[] not null default '{}',
  voiceover_config jsonb not null default '{}'::jsonb,
  voiceover_url text,
  template_id text not null default 'kinetic-obsidian',
  video_url text,
  thumbnail_url text,
  srt_content text,
  scheduled_for timestamptz,
  approval_status text not null default 'pending_review'
    check (approval_status in ('draft','pending_review','approved','rejected','published')),
  approved_at timestamptz,
  approved_by text,
  rejection_reason text,
  publish_status text not null default 'blocked_unapproved'
    check (publish_status in ('blocked_unapproved','queued','container_processing','published','failed','manual_ready')),
  ig_container_id text,
  ig_media_id text,
  publish_error text,
  published_at timestamptz,
  engine_source text not null default 'local_free',
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- DATABASE-LEVEL HARD GATE: A Reel CANNOT be marked queued or published without approval metadata
  constraint approval_required_before_publish check (
    publish_status not in ('queued','container_processing','published')
    or (approval_status in ('approved','published') and approved_at is not null and approved_by is not null)
  )
);

-- 5. Approval Audit Log (Immutable trail of every human decision)
create table if not exists public.approval_audit_log (
  id uuid primary key default gen_random_uuid(),
  reel_id uuid not null references public.reels(id) on delete cascade,
  action text not null check (action in ('approve','reject','edit','regenerate','save_draft','publish_blocked','publish_success','publish_failed')),
  actor text not null default 'owner',
  note text,
  created_at timestamptz not null default now()
);

-- 6. Reel Performance Analytics (Real Instagram Insights or Manual Android Entry; demo clearly flagged)
create table if not exists public.reel_analytics (
  id uuid primary key default gen_random_uuid(),
  reel_id uuid references public.reels(id) on delete set null,
  account_id uuid not null references public.instagram_accounts(id) on delete cascade,
  topic text not null,
  format text not null,
  snapshot_date date not null default current_date,
  views integer not null default 0,
  reach integer not null default 0,
  likes integer not null default 0,
  comments integer not null default 0,
  shares integer not null default 0,
  saves integer not null default 0,
  avg_watch_time_sec numeric(6,2) not null default 0,
  follower_growth integer not null default 0,
  source text not null default 'manual' check (source in ('meta_graph_api','manual','demo_sample')),
  created_at timestamptz not null default now()
);

-- Enable Row Level Security (configure auth policies matching your Supabase setup)
alter table public.instagram_accounts enable row level security;
alter table public.research_topics enable row level security;
alter table public.reel_ideas enable row level security;
alter table public.reels enable row level security;
alter table public.approval_audit_log enable row level security;
alter table public.reel_analytics enable row level security;

-- Example single-owner policy when authenticated via Supabase Auth:
create policy "owner_accounts" on public.instagram_accounts
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- 7. Single-workspace Durable State Snapshot (used by server/store.mjs when SUPABASE_URL is set)
-- Keeps Render free-tier restarts from wiping accounts, approvals, audit logs, or Meta tokens.
-- Note: Use SUPABASE_SERVICE_ROLE_KEY strictly on the backend server (never in browser code).
create table if not exists public.reel_factory_state (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.reel_factory_state enable row level security;

-- Performance indexes
create index if not exists idx_reels_account on public.reels(account_id);
create index if not exists idx_reels_approval on public.reels(approval_status);
create index if not exists idx_analytics_account_date on public.reel_analytics(account_id, snapshot_date desc);
create index if not exists idx_ideas_account on public.reel_ideas(account_id);
