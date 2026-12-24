import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type {
  AnalyticsEntry,
  AppSettings,
  AuditEntry,
  InstagramAccount,
  PageId,
  Reel,
  ReelIdea,
  ResearchTopic,
  ServerStatus,
} from '../types';
import {
  DEFAULT_SETTINGS,
  SEED_ACCOUNTS,
  SEED_DEMO_ANALYTICS,
  SEED_IDEAS,
  SEED_REELS,
} from '../data/seedData';
import { SEED_RESEARCH } from '../data/researchData';
import { apiRecordDecision, apiSaveAccount, apiSaveReel, fetchServerStatus } from '../lib/api';
import { scoreReelQuality } from '../lib/localEngine';
import { buildSrt, uid } from '../lib/format';

const STORAGE_KEY = 'reel_factory_ai_state_v1';

interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'warning' | 'error' | 'info';
}

interface PersistedState {
  accounts: InstagramAccount[];
  research: ResearchTopic[];
  ideas: ReelIdea[];
  reels: Reel[];
  analytics: AnalyticsEntry[];
  auditLog: AuditEntry[];
  settings: AppSettings;
}

interface AppContextValue extends PersistedState {
  page: PageId;
  setPage: (p: PageId) => void;
  activeAccountId: string; // 'all' or specific account.id
  setActiveAccountId: (id: string) => void;
  selectedReelId: string | null;
  setSelectedReelId: (id: string | null) => void;
  activeAccount: InstagramAccount | null;
  serverStatus: ServerStatus;
  refreshServerStatus: () => Promise<void>;
  toast: ToastMessage | null;
  notify: (text: string, tone?: ToastMessage['tone']) => void;
  // CRUD helpers
  upsertAccount: (acc: InstagramAccount) => void;
  deleteAccount: (id: string) => void;
  addResearch: (topic: ResearchTopic) => void;
  markResearchSaved: (id: string) => void;
  addIdeas: (newIdeas: ReelIdea[]) => void;
  markIdeaScripted: (id: string) => void;
  deleteIdea: (id: string) => void;
  createOrUpdateReel: (reel: Reel) => void;
  deleteReel: (id: string) => void;
  decideReel: (
    reelId: string,
    decision: 'approve' | 'reject' | 'save_draft' | 'request_review',
    note?: string
  ) => Promise<void>;
  addAnalyticsEntry: (entry: AnalyticsEntry) => void;
  clearDemoAnalytics: () => void;
  restoreDemoAnalytics: () => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  exportBackupJson: () => string;
  importBackupJson: (raw: string) => boolean;
  resetAllDemoData: () => void;
  pendingApprovalCount: number;
}

const AppContext = createContext<AppContextValue | null>(null);

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (Array.isArray(parsed.accounts) && parsed.accounts.length > 0) {
        return {
          accounts: parsed.accounts,
          research: Array.isArray(parsed.research) ? parsed.research : SEED_RESEARCH,
          ideas: Array.isArray(parsed.ideas) ? parsed.ideas : SEED_IDEAS,
          reels: Array.isArray(parsed.reels) ? parsed.reels : SEED_REELS,
          analytics: Array.isArray(parsed.analytics) ? parsed.analytics : SEED_DEMO_ANALYTICS,
          auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog : [],
          settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
        };
      }
    }
  } catch {
    // Ignore corrupted storage
  }
  return {
    accounts: SEED_ACCOUNTS,
    research: SEED_RESEARCH,
    ideas: SEED_IDEAS,
    reels: SEED_REELS,
    analytics: SEED_DEMO_ANALYTICS,
    auditLog: [],
    settings: DEFAULT_SETTINGS,
  };
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [page, setPage] = useState<PageId>('dashboard');
  const [activeAccountId, setActiveAccountId] = useState<string>('all');
  const [selectedReelId, setSelectedReelId] = useState<string | null>(() => loadInitialState().reels[0]?.id ?? null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [serverStatus, setServerStatus] = useState<ServerStatus>({
    online: false,
    zeroBudgetMode: true,
    aiEngine: 'local_free',
    geminiConfigured: false,
    ffmpeg: { available: false, version: null },
    tts: { available: false, engine: 'browser Web Speech API' },
    meta: { configured: false },
    supabaseConfigured: false,
    approvalGateEnforced: true,
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  const refreshServerStatus = useCallback(async () => {
    const status = await fetchServerStatus();
    setServerStatus(status);
  }, []);

  useEffect(() => {
    void refreshServerStatus();
  }, [refreshServerStatus]);

  const notify = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = uid('t');
    setToast({ id, text, tone });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3400);
  }, []);

  const upsertAccount = useCallback(
    (acc: InstagramAccount) => {
      setState((prev) => {
        const exists = prev.accounts.some((a) => a.id === acc.id);
        return {
          ...prev,
          accounts: exists ? prev.accounts.map((a) => (a.id === acc.id ? acc : a)) : [...prev.accounts, acc],
        };
      });
      if (serverStatus.online) {
        void apiSaveAccount(acc).catch(() => {});
      }
      notify(`Saved account ${acc.username}`, 'success');
    },
    [notify, serverStatus.online]
  );

  const deleteAccount = useCallback(
    (id: string) => {
      setState((prev) => {
        if (prev.accounts.length <= 1) return prev;
        return {
          ...prev,
          accounts: prev.accounts.filter((a) => a.id !== id),
          reels: prev.reels.filter((r) => r.accountId !== id),
          ideas: prev.ideas.filter((i) => i.accountId !== id),
        };
      });
      if (activeAccountId === id) setActiveAccountId('all');
      notify('Account removed', 'warning');
    },
    [activeAccountId, notify]
  );

  const addResearch = useCallback((topic: ResearchTopic) => {
    setState((prev) => ({ ...prev, research: [topic, ...prev.research] }));
  }, []);

  const markResearchSaved = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      research: prev.research.map((r) => (r.id === id ? { ...r, savedToIdeas: true } : r)),
    }));
  }, []);

  const addIdeas = useCallback((newIdeas: ReelIdea[]) => {
    setState((prev) => ({ ...prev, ideas: [...newIdeas, ...prev.ideas] }));
  }, []);

  const markIdeaScripted = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      ideas: prev.ideas.map((i) => (i.id === id ? { ...i, status: 'scripted' } : i)),
    }));
  }, []);

  const deleteIdea = useCallback((id: string) => {
    setState((prev) => ({ ...prev, ideas: prev.ideas.filter((i) => i.id !== id) }));
  }, []);

  const createOrUpdateReel = useCallback(
    (reel: Reel) => {
      const quality = scoreReelQuality({
        hook: reel.hook,
        scriptBody: reel.scriptBody,
        caption: reel.caption,
        hashtags: reel.hashtags,
        cta: reel.cta,
        scenes: reel.scenes,
      });
      const enriched: Reel = {
        ...reel,
        qualityScore: quality.score,
        qualityNotes: quality.notes,
        srtContent: buildSrt(reel.scenes),
        updatedAt: new Date().toISOString(),
      };
      setState((prev) => {
        const exists = prev.reels.some((r) => r.id === enriched.id);
        return {
          ...prev,
          reels: exists ? prev.reels.map((r) => (r.id === enriched.id ? enriched : r)) : [enriched, ...prev.reels],
        };
      });
      setSelectedReelId(enriched.id);
      if (serverStatus.online) {
        void apiSaveReel(enriched).catch(() => {});
      }
    },
    [serverStatus.online]
  );

  const deleteReel = useCallback(
    (id: string) => {
      setState((prev) => ({ ...prev, reels: prev.reels.filter((r) => r.id !== id) }));
      if (selectedReelId === id) setSelectedReelId(null);
      notify('Reel deleted', 'warning');
    },
    [notify, selectedReelId]
  );

  const decideReel = useCallback(
    async (
      reelId: string,
      decision: 'approve' | 'reject' | 'save_draft' | 'request_review',
      note = ''
    ) => {
      const target = state.reels.find((r) => r.id === reelId);
      if (!target) return;
      const now = new Date().toISOString();
      const actor = state.settings.ownerName || 'Owner';

      let updated: Reel = { ...target, updatedAt: now };
      if (decision === 'approve') {
        updated = {
          ...updated,
          approvalStatus: 'approved',
          approvedAt: now,
          approvedBy: actor,
          rejectionReason: null,
          publishStatus: 'queued',
        };
      } else if (decision === 'reject') {
        updated = {
          ...updated,
          approvalStatus: 'rejected',
          approvedAt: null,
          approvedBy: null,
          rejectionReason: note || 'Rejected during manual review',
          publishStatus: 'blocked_unapproved',
        };
      } else if (decision === 'save_draft') {
        updated = {
          ...updated,
          approvalStatus: 'draft',
          approvedAt: null,
          approvedBy: null,
          publishStatus: 'blocked_unapproved',
        };
      } else {
        updated = {
          ...updated,
          approvalStatus: 'pending_review',
          approvedAt: null,
          approvedBy: null,
          publishStatus: 'blocked_unapproved',
        };
      }

      const auditEntry: AuditEntry = {
        id: uid('aud'),
        reelId,
        action: decision,
        actor,
        note: note || `Marked ${decision.replace('_', ' ')}`,
        createdAt: now,
      };

      setState((prev) => ({
        ...prev,
        reels: prev.reels.map((r) => (r.id === reelId ? updated : r)),
        auditLog: [auditEntry, ...prev.auditLog].slice(0, 150),
      }));

      if (serverStatus.online) {
        try {
          await apiRecordDecision({ reelId, decision, actor, note, reelSnapshot: target });
        } catch (err) {
          notify(`Saved locally (backend sync note: ${(err as Error).message})`, 'warning');
          return;
        }
      }

      const labelMap = {
        approve: 'Approved & unlocked for Publishing Queue',
        reject: 'Rejected — blocked from publishing',
        save_draft: 'Saved back as Draft',
        request_review: 'Sent to Approval Center',
      };
      notify(labelMap[decision], decision === 'approve' ? 'success' : decision === 'reject' ? 'error' : 'info');
    },
    [notify, serverStatus.online, state.reels, state.settings.ownerName]
  );

  const addAnalyticsEntry = useCallback(
    (entry: AnalyticsEntry) => {
      setState((prev) => ({ ...prev, analytics: [entry, ...prev.analytics] }));
      notify('Real insight entry logged', 'success');
    },
    [notify]
  );

  const clearDemoAnalytics = useCallback(() => {
    setState((prev) => ({
      ...prev,
      analytics: prev.analytics.filter((a) => a.source !== 'demo_sample'),
      settings: { ...prev.settings, showDemoAnalytics: false },
    }));
    notify('Sample analytics cleared — showing real metrics only', 'info');
  }, [notify]);

  const restoreDemoAnalytics = useCallback(() => {
    setState((prev) => ({
      ...prev,
      analytics: [
        ...prev.analytics.filter((a) => a.source !== 'demo_sample'),
        ...SEED_DEMO_ANALYTICS,
      ],
      settings: { ...prev.settings, showDemoAnalytics: true },
    }));
    notify('Sample demo analytics restored (labeled SAMPLE)', 'info');
  }, [notify]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setState((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  }, []);

  const exportBackupJson = useCallback(() => JSON.stringify(state, null, 2), [state]);

  const importBackupJson = useCallback(
    (raw: string) => {
      try {
        const parsed = JSON.parse(raw) as PersistedState;
        if (!Array.isArray(parsed.accounts) || !Array.isArray(parsed.reels)) {
          throw new Error('Invalid backup structure');
        }
        setState({
          accounts: parsed.accounts,
          research: parsed.research || SEED_RESEARCH,
          ideas: parsed.ideas || [],
          reels: parsed.reels,
          analytics: parsed.analytics || [],
          auditLog: parsed.auditLog || [],
          settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
        });
        notify('Backup restored successfully', 'success');
        return true;
      } catch {
        notify('Invalid backup JSON file', 'error');
        return false;
      }
    },
    [notify]
  );

  const resetAllDemoData = useCallback(() => {
    const fresh: PersistedState = {
      accounts: SEED_ACCOUNTS,
      research: SEED_RESEARCH,
      ideas: SEED_IDEAS,
      reels: SEED_REELS,
      analytics: SEED_DEMO_ANALYTICS,
      auditLog: [],
      settings: DEFAULT_SETTINGS,
    };
    setState(fresh);
    setActiveAccountId('all');
    setSelectedReelId(SEED_REELS[0].id);
    notify('Workspace reset to fresh demo state', 'info');
  }, [notify]);

  const activeAccount = useMemo(
    () => (activeAccountId === 'all' ? null : state.accounts.find((a) => a.id === activeAccountId) || null),
    [activeAccountId, state.accounts]
  );

  const pendingApprovalCount = useMemo(
    () => state.reels.filter((r) => r.approvalStatus === 'pending_review').length,
    [state.reels]
  );

  const value: AppContextValue = {
    ...state,
    page,
    setPage,
    activeAccountId,
    setActiveAccountId,
    selectedReelId,
    setSelectedReelId,
    activeAccount,
    serverStatus,
    refreshServerStatus,
    toast,
    notify,
    upsertAccount,
    deleteAccount,
    addResearch,
    markResearchSaved,
    addIdeas,
    markIdeaScripted,
    deleteIdea,
    createOrUpdateReel,
    deleteReel,
    decideReel,
    addAnalyticsEntry,
    clearDemoAnalytics,
    restoreDemoAnalytics,
    updateSettings,
    exportBackupJson,
    importBackupJson,
    resetAllDemoData,
    pendingApprovalCount,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
