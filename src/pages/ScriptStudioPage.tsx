import { useEffect, useState } from 'react';
import {
  FileText,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Mic,
  Clapperboard,
  Save,
} from 'lucide-react';
import type { FactCheckItem, Reel, SceneItem } from '../types';
import { useApp } from '../store/AppContext';
import { StatusBadge } from '../components/StatusBadge';
import { generateReelDraftLocal } from '../lib/localEngine';
import { buildSrt, totalDuration, uid } from '../lib/format';

export function ScriptStudioPage() {
  const {
    accounts,
    reels,
    activeAccountId,
    selectedReelId,
    setSelectedReelId,
    createOrUpdateReel,
    decideReel,
    setPage,
    notify,
  } = useApp();

  const filteredReels = activeAccountId === 'all' ? reels : reels.filter((r) => r.accountId === activeAccountId);
  const activeReel = filteredReels.find((r) => r.id === selectedReelId) || filteredReels[0] || null;
  const [draft, setDraft] = useState<Reel | null>(activeReel);
  const [hashtagInput, setHashtagInput] = useState('');

  useEffect(() => {
    setDraft(activeReel);
    setHashtagInput(activeReel ? activeReel.hashtags.join(' ') : '');
  }, [activeReel?.id]);

  const handleNewBlank = () => {
    const acc = accounts.find((a) => a.id === activeAccountId) || accounts[0];
    if (!acc) return;
    const fresh = generateReelDraftLocal(acc, 'Educational');
    const now = new Date().toISOString();
    const reel: Reel = {
      id: uid('reel'),
      accountId: acc.id,
      ...fresh,
      approvalStatus: 'draft',
      approvedAt: null,
      approvedBy: null,
      publishStatus: 'blocked_unapproved',
      createdAt: now,
      updatedAt: now,
    };
    createOrUpdateReel(reel);
    setDraft(reel);
    setHashtagInput(reel.hashtags.join(' '));
    notify('Created new editable Reel draft', 'success');
  };

  const handleSave = (toast = true) => {
    if (!draft) return;
    const tags = hashtagInput
      .split(/[\s,]+/)
      .map((t) => t.trim())
      .filter(Boolean)
      .map((t) => (t.startsWith('#') ? t : `#${t}`));
    const updated: Reel = {
      ...draft,
      hashtags: tags,
      scriptBody: draft.scenes.map((s) => s.narration).join(' ') || draft.scriptBody,
      srtContent: buildSrt(draft.scenes),
    };
    createOrUpdateReel(updated);
    setDraft(updated);
    if (toast) notify('Script, scenes & quality checks saved', 'success');
  };

  const updateScene = (id: string, patch: Partial<SceneItem>) => {
    if (!draft) return;
    setDraft({
      ...draft,
      scenes: draft.scenes.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    });
  };

  const addScene = () => {
    if (!draft) return;
    setDraft({
      ...draft,
      scenes: [
        ...draft.scenes,
        { id: uid('s'), label: `SCENE ${draft.scenes.length + 1}`, durationSec: 5, narration: '', visualPrompt: 'Clean 9:16 visual card', captionText: '' },
      ],
    });
  };

  const removeScene = (id: string) => {
    if (!draft || draft.scenes.length <= 1) return;
    setDraft({ ...draft, scenes: draft.scenes.filter((s) => s.id !== id) });
  };

  const toggleFactStatus = (fc: FactCheckItem) => {
    if (!draft) return;
    const next: FactCheckItem['status'] =
      fc.status === 'needs_review' ? 'verified' : fc.status === 'verified' ? 'flagged' : 'needs_review';
    setDraft({
      ...draft,
      factChecks: draft.factChecks.map((f) => (f.id === fc.id ? { ...f, status: next } : f)),
    });
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      {/* Reel Picker List */}
      <aside className="xl:col-span-3 space-y-2.5">
        <button
          type="button"
          onClick={handleNewBlank}
          className="btn-primary w-full inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm"
        >
          <Plus className="h-4 w-4" /> New Script Draft
        </button>

        <div className="studio-card rounded-2xl p-2 space-y-1 max-h-[340px] xl:max-h-[70vh] overflow-y-auto">
          {filteredReels.map((r) => {
            const acc = accounts.find((a) => a.id === r.accountId);
            const active = draft?.id === r.id;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelectedReelId(r.id)}
                className={`w-full rounded-xl p-2.5 text-left transition-colors ${
                  active ? 'bg-amber-500/15 border border-amber-400/30' : 'hover:bg-white/[0.04] border border-transparent'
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
        </div>
      </aside>

      {/* Main Script Editor */}
      {!draft ? (
        <div className="xl:col-span-9 studio-card rounded-2xl p-10 text-center text-slate-400">
          Select or create a Reel script to start editing.
        </div>
      ) : (
        <section className="xl:col-span-9 space-y-4">
          <div className="studio-card rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <FileText className="h-4.5 w-4.5 text-amber-400 shrink-0" />
                <span className="font-mono text-xs text-slate-300 whitespace-nowrap">
                  Quality Score: <strong className="text-emerald-300">{draft.qualityScore}/100</strong> · {totalDuration(draft.scenes)}s total
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleSave(true)}
                  className="btn-ghost inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
                >
                  <Save className="h-3.5 w-3.5" /> Save Changes
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleSave(false);
                    setPage('voiceover');
                  }}
                  className="btn-ghost inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
                >
                  <Mic className="h-3.5 w-3.5 text-sky-400" /> Voiceover
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleSave(false);
                    setPage('video');
                  }}
                  className="btn-ghost inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
                >
                  <Clapperboard className="h-3.5 w-3.5 text-amber-400" /> Render
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    handleSave(false);
                    await decideReel(draft.id, 'request_review', 'Submitted from Script Studio');
                    setPage('approval');
                  }}
                  className="btn-emerald inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs"
                >
                  <ShieldCheck className="h-3.5 w-3.5" /> Send to Approval
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 text-xs text-slate-400 sm:col-span-2">
                Reel Title
                <input
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                  className="studio-input w-full rounded-xl px-3 py-2 text-sm font-semibold"
                />
              </label>
              <label className="space-y-1 text-xs text-slate-400 sm:col-span-2">
                Opening Hook (First 2–3 seconds)
                <input
                  value={draft.hook}
                  onChange={(e) => setDraft({ ...draft, hook: e.target.value })}
                  className="studio-input w-full rounded-xl px-3 py-2 text-sm"
                />
              </label>
            </div>

            {/* Scene Breakdown */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Scene-by-Scene Blueprint ({draft.scenes.length})
                </h3>
                <button
                  type="button"
                  onClick={addScene}
                  className="text-xs font-semibold text-amber-400 hover:text-amber-300"
                >
                  + Add Scene
                </button>
              </div>
              {draft.scenes.map((scene, idx) => (
                <div key={scene.id} className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] text-slate-500">#{idx + 1}</span>
                      <input
                        value={scene.label}
                        onChange={(e) => updateScene(scene.id, { label: e.target.value })}
                        className="studio-input rounded-lg px-2 py-1 text-xs font-mono font-bold uppercase w-28"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="flex items-center gap-1 text-[11px] text-slate-400">
                        Sec:
                        <input
                          type="number"
                          min={2}
                          max={20}
                          value={scene.durationSec}
                          onChange={(e) => updateScene(scene.id, { durationSec: Number(e.target.value) || 4 })}
                          className="studio-input w-14 rounded-lg px-2 py-1 text-xs font-mono"
                        />
                      </label>
                      {draft.scenes.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeScene(scene.id)}
                          className="p-1 text-rose-400 hover:bg-rose-500/10 rounded"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    <textarea
                      rows={2}
                      value={scene.narration}
                      onChange={(e) => updateScene(scene.id, { narration: e.target.value })}
                      placeholder="Voiceover narration..."
                      className="studio-input w-full rounded-lg px-2.5 py-1.5 text-xs"
                    />
                    <textarea
                      rows={2}
                      value={scene.captionText}
                      onChange={(e) => updateScene(scene.id, { captionText: e.target.value })}
                      placeholder="On-screen subtitle text..."
                      className="studio-input w-full rounded-lg px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <input
                    value={scene.visualPrompt}
                    onChange={(e) => updateScene(scene.id, { visualPrompt: e.target.value })}
                    placeholder="Visual direction / stock clip instruction"
                    className="studio-input w-full rounded-lg px-2.5 py-1.5 text-[11px] text-slate-300"
                  />
                </div>
              ))}
            </div>

            {/* Caption, Hashtags, CTA */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              <label className="space-y-1 text-xs text-slate-400 md:col-span-2">
                Instagram Caption
                <textarea
                  rows={4}
                  value={draft.caption}
                  onChange={(e) => setDraft({ ...draft, caption: e.target.value })}
                  className="studio-input w-full rounded-xl px-3 py-2 text-sm"
                />
              </label>
              <label className="space-y-1 text-xs text-slate-400">
                Hashtags (space separated)
                <input
                  value={hashtagInput}
                  onChange={(e) => setHashtagInput(e.target.value)}
                  className="studio-input w-full rounded-xl px-3 py-2 text-xs font-mono"
                />
              </label>
              <label className="space-y-1 text-xs text-slate-400">
                Call to Action (CTA)
                <input
                  value={draft.cta}
                  onChange={(e) => setDraft({ ...draft, cta: e.target.value })}
                  className="studio-input w-full rounded-xl px-3 py-2 text-xs"
                />
              </label>
            </div>
          </div>

          {/* Fact-Check & Quality Verification */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="studio-card rounded-2xl p-4 space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Fact-Check Verification (Tap to Toggle)
              </h3>
              {draft.factChecks.length === 0 ? (
                <p className="text-xs text-slate-500">No flagged factual claims.</p>
              ) : (
                draft.factChecks.map((fc) => (
                  <button
                    key={fc.id}
                    type="button"
                    onClick={() => toggleFactStatus(fc)}
                    className="w-full rounded-xl border border-white/[0.08] bg-white/[0.02] p-3 text-left hover:bg-white/[0.05] space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white">{fc.claim}</span>
                      {fc.status === 'verified' ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                      ) : (
                        <AlertTriangle className={`h-4 w-4 shrink-0 ${fc.status === 'flagged' ? 'text-rose-400' : 'text-amber-400'}`} />
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400">{fc.note}</p>
                    <p className="font-mono text-[10px] uppercase text-slate-500">Status: {fc.status.replace('_', ' ')}</p>
                  </button>
                ))
              )}
            </div>

            <div className="studio-card rounded-2xl p-4 space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Quality Gate Notes ({draft.qualityScore}/100)
              </h3>
              <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full transition-all"
                  style={{
                    width: `${draft.qualityScore}%`,
                    backgroundColor: draft.qualityScore >= 80 ? '#10b981' : '#f59e0b',
                  }}
                />
              </div>
              <ul className="space-y-1.5 text-xs text-slate-300 list-disc pl-4">
                {draft.qualityNotes.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
