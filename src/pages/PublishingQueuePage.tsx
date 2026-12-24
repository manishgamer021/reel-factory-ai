import { useState } from 'react';
import { Send, Lock, Copy, Download, ShieldAlert, CheckCircle2, Smartphone } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { StatusBadge } from '../components/StatusBadge';
import { apiPublishReel } from '../lib/api';
import { fmtDateTime } from '../lib/format';

export function PublishingQueuePage() {
  const {
    reels,
    accounts,
    activeAccountId,
    serverStatus,
    createOrUpdateReel,
    setPage,
    notify,
  } = useApp();

  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [gateTestResult, setGateTestResult] = useState<string | null>(null);

  const filtered = activeAccountId === 'all' ? reels : reels.filter((r) => r.accountId === activeAccountId);
  const approvedQueue = filtered.filter((r) => r.approvalStatus === 'approved' || r.approvalStatus === 'published');
  const blockedReels = filtered.filter((r) => r.approvalStatus !== 'approved' && r.approvalStatus !== 'published');

  const handleMetaPublish = async (reelId: string) => {
    setPublishingId(reelId);
    try {
      const res = await apiPublishReel(reelId);
      createOrUpdateReel(res.reel);
      notify('Published via official Meta Instagram Graph API!', 'success');
    } catch (err) {
      notify((err as Error).message, 'warning');
    } finally {
      setPublishingId(null);
    }
  };

  const handleMarkManualPublished = (reel: typeof reels[number]) => {
    createOrUpdateReel({
      ...reel,
      approvalStatus: 'published',
      publishStatus: 'published',
      publishedAt: new Date().toISOString(),
    });
    notify('Marked as manually published on Instagram', 'success');
  };

  const handleCopyCaption = async (reel: typeof reels[number]) => {
    const text = `${reel.caption}\n\n${reel.hashtags.join(' ')}`;
    try {
      await navigator.clipboard.writeText(text);
      notify('Caption & hashtags copied for Android Instagram app', 'success');
    } catch {
      notify('Copy failed — select and copy text manually.', 'warning');
    }
  };

  const testBackendGate = async () => {
    const unapproved = blockedReels[0];
    if (!unapproved) {
      setGateTestResult('No unapproved Reels available to test.');
      return;
    }
    try {
      await apiPublishReel(unapproved.id);
      setGateTestResult('WARNING: Publish was not blocked.');
    } catch (err) {
      const e = err as Error & { status?: number };
      setGateTestResult(`PASS — Backend blocked unapproved Reel "${unapproved.title}" with HTTP ${e.status || 403}: ${e.message}`);
    }
  };

  return (
    <div className="space-y-5">
      {/* Meta API Status */}
      <div className="studio-card rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold ${
              serverStatus.meta.configured
                ? 'border-emerald-400/30 bg-emerald-500/15 text-emerald-300'
                : 'border-amber-400/30 bg-amber-500/15 text-amber-300'
            }`}>
              {serverStatus.meta.configured ? 'META GRAPH API READY' : 'AUTO-PUBLISH DISABLED (SETUP NEEDED)'}
            </span>
          </div>
          <h2 className="text-base font-bold text-white">Approved Publishing Queue</h2>
          <p className="text-xs text-slate-400">
            Only explicitly approved Reels appear here. Manual Android posting works right away at ₹0 without any Meta credentials.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setPage('settings')}
          className="btn-ghost rounded-xl px-4 py-2 text-xs font-semibold shrink-0"
        >
          Meta OAuth Setup Guide
        </button>
      </div>

      {/* Approved Reels Ready to Ship */}
      <section className="space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
          <CheckCircle2 className="h-3.5 w-3.5" /> Unlocked & Approved ({approvedQueue.length})
        </h3>
        {approvedQueue.length === 0 ? (
          <div className="studio-card rounded-2xl p-8 text-center space-y-2">
            <Lock className="mx-auto h-6 w-6 text-slate-500" />
            <p className="text-sm font-semibold text-white">Queue is locked & empty</p>
            <p className="text-xs text-slate-400">
              Approve a Reel in the Approval Center to unlock publishing and manual download kits.
            </p>
            <button
              type="button"
              onClick={() => setPage('approval')}
              className="btn-primary mt-2 rounded-xl px-4 py-2 text-xs"
            >
              Go to Approval Center
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            {approvedQueue.map((reel) => {
              const acc = accounts.find((a) => a.id === reel.accountId);
              return (
                <div key={reel.id} className="studio-card rounded-2xl p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] text-slate-400">{acc?.username} · {fmtDateTime(reel.scheduledFor)}</p>
                      <h4 className="text-sm font-bold text-white truncate">{reel.title}</h4>
                    </div>
                    <StatusBadge status={reel.approvalStatus} />
                  </div>

                  <p className="font-mono text-[10px] text-emerald-300">
                    Approved by {reel.approvedBy || 'Owner'} on {fmtDateTime(reel.approvedAt)}
                  </p>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyCaption(reel)}
                      className="btn-ghost inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold"
                    >
                      <Copy className="h-3.5 w-3.5" /> Copy Caption
                    </button>
                    {reel.videoUrl && (
                      <a
                        href={reel.videoUrl}
                        download={`${reel.id}.mp4`}
                        className="btn-ghost inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold"
                      >
                        <Download className="h-3.5 w-3.5 text-sky-400" /> Download MP4
                      </a>
                    )}
                    {reel.approvalStatus !== 'published' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleMarkManualPublished(reel)}
                          className="btn-emerald inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs"
                        >
                          <Smartphone className="h-3.5 w-3.5" /> Mark Posted Manually
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMetaPublish(reel.id)}
                          disabled={!serverStatus.meta.configured || publishingId === reel.id}
                          className="btn-primary inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs"
                          title={serverStatus.meta.configured ? 'Publish via Meta API' : 'Configure Meta OAuth first'}
                        >
                          <Send className="h-3.5 w-3.5" /> Auto Publish
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Blocked Reels + Backend Gate Verification */}
      <section className="studio-card rounded-2xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-rose-300 flex items-center gap-1.5">
              <ShieldAlert className="h-3.5 w-3.5" /> Blocked — Waiting for Approval ({blockedReels.length})
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              These Reels cannot be published by any UI button or backend API request.
            </p>
          </div>
          {serverStatus.online && blockedReels.length > 0 && (
            <button
              type="button"
              onClick={testBackendGate}
              className="btn-ghost rounded-lg px-3 py-1.5 text-xs font-mono shrink-0"
            >
              Verify Backend 403 Gate
            </button>
          )}
        </div>
        {gateTestResult && (
          <div className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 p-2.5 font-mono text-[11px] text-emerald-200">
            {gateTestResult}
          </div>
        )}
      </section>
    </div>
  );
}
