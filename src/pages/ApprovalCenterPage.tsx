import { useState } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Edit3,
  RefreshCw,
  Archive,
  Calendar,
  Loader2,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { ReelPreview } from '../components/ReelPreview';
import { StatusBadge } from '../components/StatusBadge';
import { apiGenerateDraft } from '../lib/api';
import { generateReelDraftLocal } from '../lib/localEngine';
import { fmtDateTime } from '../lib/format';

export function ApprovalCenterPage() {
  const {
    reels,
    accounts,
    activeAccountId,
    selectedReelId,
    setSelectedReelId,
    decideReel,
    createOrUpdateReel,
    serverStatus,
    auditLog,
    setPage,
    notify,
  } = useApp();

  const [rejectNote, setRejectNote] = useState('');
  const [regenerating, setRegenerating] = useState(false);

  const filtered = activeAccountId === 'all' ? reels : reels.filter((r) => r.accountId === activeAccountId);
  const pendingFirst = [...filtered].sort((a, b) => {
    const score = (s: string) => (s === 'pending_review' ? 0 : s === 'draft' ? 1 : s === 'approved' ? 2 : 3);
    return score(a.approvalStatus) - score(b.approvalStatus);
  });

  const activeReel = pendingFirst.find((r) => r.id === selectedReelId) || pendingFirst[0] || null;
  const account = activeReel ? accounts.find((a) => a.id === activeReel.accountId) || accounts[0] : accounts[0];

  const handleRegenerate = async () => {
    if (!activeReel || !account) return;
    setRegenerating(true);
    try {
      let nextDraft = null;
      if (serverStatus.online) {
        try {
          const res = await apiGenerateDraft({
            accountId: account.id,
            topic: activeReel.title,
            format: activeReel.format,
          });
          nextDraft = res.draft;
        } catch {
          // fallback
        }
      }
      const local = generateReelDraftLocal(account, activeReel.format, activeReel.title);
      const merged = nextDraft ? { ...local, ...nextDraft } : local;
      createOrUpdateReel({
        ...activeReel,
        hook: merged.hook,
        scriptBody: merged.scriptBody,
        scenes: merged.scenes,
        caption: merged.caption,
        hashtags: merged.hashtags,
        cta: merged.cta,
        factChecks: merged.factChecks,
        approvalStatus: 'pending_review',
        approvedAt: null,
        approvedBy: null,
        publishStatus: 'blocked_unapproved',
      });
      notify('Regenerated fresh script & hook — please review before approving', 'info');
    } finally {
      setRegenerating(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-amber-400/25 bg-amber-500/[0.06] p-4 flex items-start gap-3">
        <ShieldCheck className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
        <div>
          <h2 className="text-sm font-bold text-amber-200">Mandatory Human Approval Center</h2>
          <p className="text-xs text-amber-200/75 mt-0.5">
            Nothing can enter the Publishing Queue or hit Instagram without your explicit tap on <strong>APPROVE</strong>. Enforced on both frontend and backend (HTTP 403 gate).
          </p>
        </div>
      </div>

      {pendingFirst.length === 0 ? (
        <div className="studio-card rounded-2xl p-10 text-center text-slate-400">
          No Reels in this workspace yet. Generate an idea and write a script to review here.
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          {/* Review Queue Sidebar */}
          <aside className="xl:col-span-3 space-y-2 max-h-[300px] xl:max-h-[75vh] overflow-y-auto pr-0.5">
            {pendingFirst.map((r) => {
              const acc = accounts.find((a) => a.id === r.accountId);
              const selected = activeReel?.id === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedReelId(r.id)}
                  className={`w-full rounded-xl border p-3 text-left transition-colors ${
                    selected
                      ? 'border-amber-400/45 bg-amber-500/12'
                      : 'border-white/[0.07] bg-[#10141a] hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1">
                    <span className="font-mono text-[10px] text-slate-400 break-all">{acc?.username}</span>
                    <StatusBadge status={r.approvalStatus} />
                  </div>
                  <p className="line-clamp-2 text-xs font-semibold text-white">{r.title}</p>
                </button>
              );
            })}
          </aside>

          {/* Active Review Card */}
          {activeReel && account && (
            <section className="xl:col-span-9 studio-card rounded-2xl p-4 sm:p-5 space-y-5">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Visual Preview + Thumbnail */}
                <div className="lg:col-span-4 flex flex-col items-center gap-3">
                  <ReelPreview reel={activeReel} account={account} />
                  {activeReel.thumbnailUrl && (
                    <div className="w-full max-w-[200px] rounded-lg border border-white/10 overflow-hidden">
                      <img src={activeReel.thumbnailUrl} alt="Reel thumbnail" className="w-full h-24 object-cover" />
                      <p className="bg-black/60 py-1 text-center font-mono text-[10px] text-slate-300">Thumbnail Attached</p>
                    </div>
                  )}
                </div>

                {/* Metadata + Content */}
                <div className="lg:col-span-8 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs text-slate-400">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: account.primaryColor }}
                        />
                        <span className="font-semibold text-white">{account.name}</span>
                        <span className="font-mono">{account.username}</span>
                      </div>
                      <h3 className="text-lg font-extrabold text-white">{activeReel.title}</h3>
                    </div>
                    <StatusBadge status={activeReel.approvalStatus} />
                  </div>

                  <div className="flex flex-wrap gap-2 text-xs text-slate-300">
                    <span className="inline-flex items-center gap-1 rounded-lg bg-white/[0.05] border border-white/10 px-2.5 py-1 font-mono">
                      <Calendar className="h-3.5 w-3.5 text-amber-400" />
                      {fmtDateTime(activeReel.scheduledFor)}
                    </span>
                    <span className="rounded-lg bg-white/[0.05] border border-white/10 px-2.5 py-1 font-mono">
                      Format: {activeReel.format}
                    </span>
                    <span className="rounded-lg bg-emerald-500/10 border border-emerald-400/25 px-2.5 py-1 font-mono text-emerald-300">
                      Quality: {activeReel.qualityScore}/100
                    </span>
                  </div>

                  <div className="space-y-1">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">Script Narration</p>
                    <div className="rounded-xl border border-white/[0.07] bg-[#0b0f14] p-3 text-xs text-slate-200 leading-relaxed">
                      {activeReel.scriptBody}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">Caption</p>
                    <div className="rounded-xl border border-white/[0.07] bg-[#0b0f14] p-3 text-xs text-slate-200 whitespace-pre-wrap leading-relaxed">
                      {activeReel.caption}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {activeReel.hashtags.map((tag) => (
                      <span key={tag} className="rounded-md bg-sky-500/10 border border-sky-400/20 px-2 py-0.5 font-mono text-[11px] text-sky-300">
                        {tag}
                      </span>
                    ))}
                  </div>

                  <input
                    value={rejectNote}
                    onChange={(e) => setRejectNote(e.target.value)}
                    placeholder="Optional note (e.g., tweak hook or verify stat before approving)"
                    className="studio-input w-full rounded-xl px-3 py-2 text-xs"
                  />

                  {/* 5 Mandatory Actions */}
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      id="approve-reel-btn"
                      type="button"
                      onClick={() => decideReel(activeReel.id, 'approve', rejectNote)}
                      className="btn-emerald inline-flex flex-1 min-w-[120px] items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs"
                    >
                      <CheckCircle2 className="h-4 w-4 shrink-0" /> APPROVE
                    </button>
                    <button
                      id="reject-reel-btn"
                      type="button"
                      onClick={() => {
                        void decideReel(activeReel.id, 'reject', rejectNote || 'Needs revision');
                        setRejectNote('');
                      }}
                      className="inline-flex flex-1 min-w-[110px] items-center justify-center gap-1.5 rounded-xl border border-rose-400/35 bg-rose-500/15 px-3.5 py-2.5 text-xs font-bold text-rose-200 hover:bg-rose-500/25"
                    >
                      <XCircle className="h-4 w-4 shrink-0" /> REJECT
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedReelId(activeReel.id);
                        setPage('scripts');
                      }}
                      className="btn-ghost inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold"
                    >
                      <Edit3 className="h-3.5 w-3.5 shrink-0" /> EDIT
                    </button>
                    <button
                      type="button"
                      onClick={handleRegenerate}
                      disabled={regenerating}
                      className="btn-ghost inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold"
                    >
                      {regenerating ? <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5 shrink-0" />}
                      REGENERATE
                    </button>
                    <button
                      type="button"
                      onClick={() => decideReel(activeReel.id, 'save_draft', rejectNote)}
                      className="btn-ghost inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold"
                    >
                      <Archive className="h-3.5 w-3.5 shrink-0" /> DRAFT
                    </button>
                  </div>
                </div>
              </div>

              {/* Recent Audit Log */}
              {auditLog.length > 0 && (
                <div className="border-t border-white/[0.07] pt-4 space-y-2">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">Recent Approval Audit Trail</p>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto">
                    {auditLog.slice(0, 6).map((a) => (
                      <div key={a.id} className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                        <span>
                          <strong className="text-slate-200 uppercase font-mono">{a.action}</strong> · {a.actor} — {a.note}
                        </span>
                        <span className="font-mono text-[10px] shrink-0">{fmtDateTime(a.createdAt)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
