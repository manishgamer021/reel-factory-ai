import {
  ShieldCheck,
  Lightbulb,
  Clapperboard,
  Send,
  ArrowRight,
  Users,
  CheckCircle2,
  AlertTriangle,
  Zap,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { StatusBadge } from '../components/StatusBadge';
import { fmtNum, calcEngagementRate, fmtDate } from '../lib/format';

export function DashboardPage() {
  const {
    accounts,
    reels,
    ideas,
    analytics,
    activeAccountId,
    setActiveAccountId,
    setPage,
    setSelectedReelId,
    serverStatus,
  } = useApp();

  const filteredReels = activeAccountId === 'all' ? reels : reels.filter((r) => r.accountId === activeAccountId);
  const filteredIdeas = activeAccountId === 'all' ? ideas : ideas.filter((i) => i.accountId === activeAccountId);
  const filteredAnalytics = activeAccountId === 'all' ? analytics : analytics.filter((a) => a.accountId === activeAccountId);

  const pendingReels = filteredReels.filter((r) => r.approvalStatus === 'pending_review');
  const approvedReels = filteredReels.filter((r) => r.approvalStatus === 'approved');
  const totalViews = filteredAnalytics.reduce((sum, a) => sum + a.views, 0);
  const avgEng = filteredAnalytics.length
    ? filteredAnalytics.reduce((sum, a) => sum + calcEngagementRate(a), 0) / filteredAnalytics.length
    : 0;
  const hasDemoAnalytics = filteredAnalytics.some((a) => a.source === 'demo_sample');

  const kpis = [
    { label: 'Active Pages', value: String(accounts.length), sub: 'Isolated brands', icon: Users, tone: 'text-sky-400', action: () => setPage('accounts') },
    { label: 'Pending Approval', value: String(pendingReels.length), sub: 'Locked until approved', icon: ShieldCheck, tone: 'text-amber-400', action: () => setPage('approval') },
    { label: 'Approved Queue', value: String(approvedReels.length), sub: 'Ready to publish', icon: Send, tone: 'text-emerald-400', action: () => setPage('queue') },
    { label: hasDemoAnalytics ? 'Views (Sample)' : 'Real Views', value: fmtNum(totalViews), sub: `${avgEng.toFixed(1)}% avg ER`, icon: Zap, tone: 'text-slate-100', action: () => setPage('analytics') },
  ];

  return (
    <div className="space-y-5">
      {/* Zero-budget status strip */}
      <div className="studio-card rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
            <span className="rounded-md bg-emerald-500/15 border border-emerald-400/25 px-2 py-0.5 text-emerald-300 font-mono">
              ₹0 ZERO-BUDGET MODE
            </span>
            <span className="rounded-md bg-amber-500/15 border border-amber-400/25 px-2 py-0.5 text-amber-300 font-mono">
              {serverStatus.geminiConfigured ? 'GEMINI FREE API' : 'LOCAL FREE ENGINE'}
            </span>
            <span className="rounded-md bg-white/5 border border-white/10 px-2 py-0.5 text-slate-300 font-mono">
              {serverStatus.ffmpeg.available ? 'FFMPEG 1080×1920 READY' : 'CANVAS 9:16 FALLBACK'}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
            Your mobile Reel studio is ready.
          </h2>
          <p className="text-sm text-slate-400 max-w-2xl">
            Manage {accounts.length} faceless Instagram pages from Android. Every generated Reel stays blocked until you explicitly approve it.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setPage('ideas')}
            className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm"
          >
            <Lightbulb className="h-4 w-4" />
            Generate Ideas
          </button>
          <button
            type="button"
            onClick={() => setPage('approval')}
            className="btn-ghost inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold"
          >
            <ShieldCheck className="h-4 w-4 text-amber-400" />
            Review ({pendingReels.length})
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.label}
              type="button"
              onClick={kpi.action}
              className="studio-card rounded-2xl p-4 text-left hover:border-white/15 transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-400">{kpi.label}</span>
                <Icon className={`h-4 w-4 ${kpi.tone}`} />
              </div>
              <p className="tabular mt-2 text-2xl sm:text-3xl font-extrabold text-white">{kpi.value}</p>
              <p className="mt-0.5 text-[11px] text-slate-500">{kpi.sub}</p>
            </button>
          );
        })}
      </div>

      {/* Approval Alert Banner */}
      {pendingReels.length > 0 && (
        <div className="rounded-2xl border border-amber-400/25 bg-amber-500/[0.06] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-amber-200">
                {pendingReels.length} Reel{pendingReels.length > 1 ? 's' : ''} waiting for your human approval
              </p>
              <p className="text-xs text-amber-200/75 mt-0.5">
                Auto-publishing is strictly locked on both frontend and backend until you tap APPROVE.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setPage('approval')}
            className="btn-primary inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs shrink-0"
          >
            Open Approval Center <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Main Grid: Accounts Snapshot + Recent Pipeline */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-4">
        <section className="xl:col-span-3 studio-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3.5">
            <h3 className="text-sm font-bold text-white">Recent Reel Pipeline</h3>
            <button
              type="button"
              onClick={() => setPage('scripts')}
              className="text-xs font-semibold text-amber-400 hover:text-amber-300"
            >
              Open Script Studio →
            </button>
          </div>
          {filteredReels.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center">
              No Reels for this filter yet. Generate an idea to start!
            </p>
          ) : (
            <div className="space-y-2.5">
              {filteredReels.slice(0, 6).map((reel) => {
                const acc = accounts.find((a) => a.id === reel.accountId);
                return (
                  <button
                    key={reel.id}
                    type="button"
                    onClick={() => {
                      setSelectedReelId(reel.id);
                      setPage(reel.approvalStatus === 'pending_review' ? 'approval' : 'scripts');
                    }}
                    className="w-full flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-xl border border-white/[0.06] bg-white/[0.025] p-3 text-left hover:bg-white/[0.05] transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{ backgroundColor: acc?.primaryColor || '#f59e0b' }}
                        />
                        <span className="font-mono text-[11px] text-slate-400 truncate">
                          {acc?.username || '@page'} · {reel.format}
                        </span>
                      </div>
                      <p className="truncate text-sm font-semibold text-white">{reel.title}</p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="font-mono text-[11px] text-slate-400 hidden md:inline">
                        {fmtDate(reel.scheduledFor)}
                      </span>
                      <span className="font-mono text-[11px] text-emerald-300">Q{reel.qualityScore}</span>
                      <StatusBadge status={reel.approvalStatus} />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="xl:col-span-2 studio-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3.5">
            <h3 className="text-sm font-bold text-white">Instagram Pages ({accounts.length})</h3>
            <button
              type="button"
              onClick={() => setPage('accounts')}
              className="text-xs font-semibold text-amber-400 hover:text-amber-300"
            >
              Manage →
            </button>
          </div>
          <div className="space-y-2">
            {accounts.map((acc) => {
              const count = reels.filter((r) => r.accountId === acc.id).length;
              const isSelected = activeAccountId === acc.id;
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => setActiveAccountId(isSelected ? 'all' : acc.id)}
                  className={`w-full flex items-center justify-between gap-3 rounded-xl border p-3 text-left transition-colors ${
                    isSelected
                      ? 'border-amber-400/35 bg-amber-500/10'
                      : 'border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.05]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="h-9 w-9 shrink-0 rounded-lg flex items-center justify-center font-extrabold text-xs text-[#090b0e]"
                      style={{ backgroundColor: acc.primaryColor }}
                    >
                      {acc.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-white">{acc.name}</p>
                      <p className="truncate font-mono text-[11px] text-slate-400">{acc.username}</p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="tabular text-xs font-bold text-slate-200">
                      {count} {count === 1 ? 'reel' : 'reels'}
                    </p>
                    <p className="text-[10px] text-slate-500">{acc.postingTime} IST</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Quick 14-Stage Automation Summary */}
      <section className="studio-card rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 className="text-sm font-bold text-white">Factory Pipeline Checklist</h3>
          <span className="font-mono text-[11px] text-slate-400">{filteredIdeas.length} active ideas saved</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-xs">
          {[
            { label: 'Research', p: 'research' as const },
            { label: 'Ideas & Hooks', p: 'ideas' as const },
            { label: 'Script & Checks', p: 'scripts' as const },
            { label: 'Voiceover', p: 'voiceover' as const },
            { label: '9:16 Video', p: 'video' as const },
            { label: 'Human Approval', p: 'approval' as const },
            { label: 'Publish & Stats', p: 'queue' as const },
          ].map((step) => (
            <button
              key={step.label}
              type="button"
              onClick={() => setPage(step.p)}
              className="flex items-center gap-1.5 rounded-lg border border-white/[0.06] bg-white/[0.025] px-2.5 py-2 text-left text-slate-300 hover:border-amber-400/30 hover:text-white transition-colors"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
              <span className="truncate font-medium">{step.label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Mobile secondary CTA */}
      <div className="grid grid-cols-2 gap-2.5 sm:hidden">
        <button
          type="button"
          onClick={() => setPage('video')}
          className="btn-ghost flex items-center justify-center gap-2 rounded-xl py-3 text-xs font-semibold"
        >
          <Clapperboard className="h-4 w-4 text-sky-400" />
          Video Studio
        </button>
        <button
          type="button"
          onClick={() => setPage('queue')}
          className="btn-ghost flex items-center justify-center gap-2 rounded-xl py-3 text-xs font-semibold"
        >
          <Send className="h-4 w-4 text-emerald-400" />
          Publish Queue
        </button>
      </div>
    </div>
  );
}
