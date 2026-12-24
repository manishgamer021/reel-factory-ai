export type PageId =
  | 'dashboard'
  | 'accounts'
  | 'research'
  | 'ideas'
  | 'scripts'
  | 'voiceover'
  | 'video'
  | 'calendar'
  | 'approval'
  | 'queue'
  | 'analytics'
  | 'settings';

export type ReelFormat =
  | 'Educational'
  | 'Motivational'
  | 'Storytelling'
  | 'Listicles'
  | 'Facts'
  | 'Cinematic'
  | 'News explainers';

export type ApprovalStatus =
  | 'draft'
  | 'pending_review'
  | 'approved'
  | 'rejected'
  | 'published';

export type PublishStatus =
  | 'blocked_unapproved'
  | 'queued'
  | 'container_processing'
  | 'published'
  | 'failed'
  | 'manual_ready';

export interface InstagramAccount {
  id: string;
  name: string;
  username: string;
  niche: string;
  brandIdentity: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  contentTone: string;
  postingDays: string[];
  postingTime: string;
  timezone: string;
  targetAudience: string;
  metaConnected: boolean;
  isDemo?: boolean;
}

export interface ResearchTopic {
  id: string;
  accountId: string;
  title: string;
  angle: string;
  sourceNote: string;
  audiencePain: string;
  trendScore: number;
  format: ReelFormat;
  savedToIdeas?: boolean;
}

export interface ReelIdea {
  id: string;
  accountId: string;
  topic: string;
  hook: string;
  format: ReelFormat;
  angle: string;
  cta: string;
  status: 'new' | 'scripted' | 'archived';
  engineSource: 'gemini_free' | 'local_free';
  fingerprint: string;
  createdAt: string;
}

export interface SceneItem {
  id: string;
  label: string;
  durationSec: number;
  narration: string;
  visualPrompt: string;
  captionText: string;
}

export interface FactCheckItem {
  id: string;
  claim: string;
  status: 'verified' | 'needs_review' | 'flagged';
  note: string;
}

export interface VoiceoverConfig {
  voice: string;
  speed: number;
  pitch: number;
  ambientMusic?: boolean;
  musicMood?: 'Minimal Pulse' | 'Warm Focus' | 'Deep Cinematic' | 'None';
}

export interface VideoTemplate {
  id: string;
  name: string;
  description: string;
  layout: 'editorial' | 'kinetic' | 'minimal' | 'split';
  resolution: '1080x1920' | '720x1280';
  badge: string;
}

export interface Reel {
  id: string;
  accountId: string;
  ideaId?: string | null;
  title: string;
  format: ReelFormat;
  hook: string;
  scriptBody: string;
  scenes: SceneItem[];
  caption: string;
  hashtags: string[];
  cta: string;
  factChecks: FactCheckItem[];
  qualityScore: number;
  qualityNotes: string[];
  templateId: string;
  voiceoverConfig: VoiceoverConfig;
  voiceoverUrl?: string | null;
  videoUrl?: string | null;
  thumbnailUrl?: string | null;
  srtContent?: string | null;
  scheduledFor?: string | null;
  approvalStatus: ApprovalStatus;
  approvedAt?: string | null;
  approvedBy?: string | null;
  rejectionReason?: string | null;
  publishStatus: PublishStatus;
  igContainerId?: string | null;
  igMediaId?: string | null;
  publishError?: string | null;
  publishedAt?: string | null;
  engineSource: 'gemini_free' | 'local_free';
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuditEntry {
  id: string;
  reelId: string;
  action: string;
  actor: string;
  note: string;
  createdAt: string;
}

export interface AnalyticsEntry {
  id: string;
  reelId?: string | null;
  accountId: string;
  topic: string;
  format: ReelFormat;
  date: string;
  views: number;
  reach: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  avgWatchTimeSec: number;
  followerGrowth: number;
  source: 'meta_graph_api' | 'manual' | 'demo_sample';
}

export interface StockClip {
  id: string;
  provider: 'pixabay' | 'pexels';
  title: string;
  author: string;
  durationSec: number;
  width: number;
  height: number;
  isPortrait: boolean;
  videoUrl: string;
  thumbnailUrl: string;
  pageUrl: string;
  license: string;
}

export interface ServerStatus {
  online: boolean;
  zeroBudgetMode: boolean;
  aiEngine: 'gemini_free' | 'local_free';
  geminiConfigured: boolean;
  geminiModel?: string;
  ffmpeg: { available: boolean; version: string | null };
  tts: { available: boolean; engine: string };
  meta: { configured: boolean; version?: string; redirectUri?: string };
  stockMedia?: { configured: boolean; pixabay: boolean; pexels: boolean; providers: string[] };
  storageBackend?: 'supabase' | 'local_json';
  supabaseConfigured: boolean;
  approvalGateEnforced: boolean;
}

export interface AppSettings {
  ownerName: string;
  strictApprovalRequired: boolean;
  defaultResolution: '1080x1920' | '720x1280';
  defaultTimezone: string;
  showDemoAnalytics: boolean;
  supabaseUrl: string;
  supabaseAnonKey: string;
  n8nWebhookNote: string;
}
