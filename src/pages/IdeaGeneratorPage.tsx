import { useState } from 'react';
import { Lightbulb, Sparkles, ArrowRight, Trash2, Loader2 } from 'lucide-react';
import type { Reel, ReelFormat } from '../types';
import { useApp } from '../store/AppContext';
import { apiGenerateDraft, apiGenerateIdeas } from '../lib/api';
import { generateIdeasLocal, generateReelDraftLocal } from '../lib/localEngine';
import { buildSrt, uid } from '../lib/format';

const FORMATS: ReelFormat[] = [
  'Educational',
  'Motivational',
  'Storytelling',
  'Listicles',
  'Facts',
  'Cinematic',
  'News explainers',
];

export function IdeaGeneratorPage() {
  const {
    accounts,
    activeAccountId,
    ideas,
    addIdeas,
    markIdeaScripted,
    deleteIdea,
    createOrUpdateReel,
    setPage,
    serverStatus,
    notify,
  } = useApp();

  const [targetId, setTargetId] = useState(activeAccountId === 'all' ? accounts[0]?.id || '' : activeAccountId);
  const [format, setFormat] = useState<ReelFormat>('Educational');
  const [count, setCount] = useState(4);
  const [loading, setLoading] = useState(false);
  const [scriptingId, setScriptingId] = useState<string | null>(null);

  const selectedAccount = accounts.find((a) => a.id === targetId) || accounts[0];
  const visibleIdeas = activeAccountId === 'all' ? ideas : ideas.filter((i) => i.accountId === activeAccountId);

  const handleGenerate = async () => {
    if (!selectedAccount) return;
    setLoading(true);
    try {
      const existingFingerprints = ideas
        .filter((i) => i.accountId === selectedAccount.id)
        .map((i) => i.fingerprint);

      if (serverStatus.online) {
        try {
          const res = await apiGenerateIdeas({
            accountId: selectedAccount.id,
            format,
            count,
            existingFingerprints,
          });
          addIdeas(res.ideas);
          notify(
            `Generated ${res.ideas.length} unique ideas via ${res.engineSource === 'gemini_free' ? 'Gemini Free API' : 'Local Free Engine'}`,
            'success'
          );
          return;
        } catch {
          // fallback below
        }
      }

      const local = generateIdeasLocal(selectedAccount, format, count, existingFingerprints);
      addIdeas(local);
      notify(`Generated ${local.length} unique ideas (Local Free Engine)`, 'success');
    } finally {
      setLoading(false);
    }
  };

  const handleConvertToScript = async (idea: typeof ideas[number]) => {
    const acc = accounts.find((a) => a.id === idea.accountId) || selectedAccount;
    if (!acc) return;
    setScriptingId(idea.id);
    try {
      let draftPayload: Partial<Reel> | null = null;
      if (serverStatus.online) {
        try {
          const res = await apiGenerateDraft({
            accountId: acc.id,
            topic: idea.topic,
            hook: idea.hook,
            format: idea.format,
          });
          draftPayload = res.draft;
        } catch {
          // fallback below
        }
      }
      const localDraft = generateReelDraftLocal(acc, idea.format, idea.topic, idea.hook);
      const merged = draftPayload ? { ...localDraft, ...draftPayload } : localDraft;
      const now = new Date().toISOString();
      const reel: Reel = {
        id: uid('reel'),
        accountId: acc.id,
        ideaId: idea.id,
        title: merged.title,
        format: idea.format,
        hook: merged.hook,
        scriptBody: merged.scriptBody,
        scenes: merged.scenes,
        caption: merged.caption,
        hashtags: merged.hashtags,
        cta: merged.cta,
        factChecks: merged.factChecks,
        qualityScore: merged.qualityScore,
        qualityNotes: merged.qualityNotes,
        templateId: merged.templateId,
        voiceoverConfig: merged.voiceoverConfig,
        srtContent: buildSrt(merged.scenes),
        scheduledFor: new Date(Date.now() + 86_400_000).toISOString(),
        approvalStatus: 'pending_review',
        approvedAt: null,
        approvedBy: null,
        publishStatus: 'blocked_unapproved',
        engineSource: merged.engineSource || 'local_free',
        createdAt: now,
        updatedAt: now,
      };
      createOrUpdateReel(reel);
      markIdeaScripted(idea.id);
      notify('Script & scenes created — sent to Script Studio', 'success');
      setPage('scripts');
    } finally {
      setScriptingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Generator Controls */}
      <div className="studio-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Lightbulb className="h-4.5 w-4.5 text-amber-400" />
              Non-Repetitive Reel Idea & Hook Generator
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Deduplicates automatically against existing topic fingerprints per Instagram page.
            </p>
          </div>
          <span className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 font-mono text-[10px] text-emerald-300">
            Engine: {serverStatus.geminiConfigured ? 'Gemini Free API' : 'Local Free Engine (₹0)'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <label className="space-y-1 text-xs text-slate-400 sm:col-span-4">
            Target Page
            <select
              value={targetId}
              onChange={(e) => setTargetId(e.target.value)}
              className="studio-input w-full rounded-xl px-3 py-2.5 text-sm"
            >
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>{acc.name} ({acc.username})</option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-xs text-slate-400 sm:col-span-4">
            Reel Format
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as ReelFormat)}
              className="studio-input w-full rounded-xl px-3 py-2.5 text-sm"
            >
              {FORMATS.map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-xs text-slate-400 sm:col-span-2">
            Ideas
            <select
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              className="studio-input w-full rounded-xl px-3 py-2.5 text-sm"
            >
              {[2, 4, 6].map((n) => (
                <option key={n} value={n}>{n} ideas</option>
              ))}
            </select>
          </label>
          <div className="flex items-end sm:col-span-2">
            <button
              id="generate-ideas-btn"
              type="button"
              onClick={handleGenerate}
              disabled={loading}
              className="btn-primary w-full inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              Generate
            </button>
          </div>
        </div>
      </div>

      {/* Generated Ideas Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {visibleIdeas.map((idea) => {
          const acc = accounts.find((a) => a.id === idea.accountId);
          return (
            <div key={idea.id} className="studio-card rounded-2xl p-4 flex flex-col justify-between gap-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: acc?.primaryColor || '#f59e0b' }}
                    />
                    <span className="truncate font-mono text-[11px] text-slate-400">
                      {acc?.username} · {idea.format}
                    </span>
                  </div>
                  <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                    {idea.engineSource === 'gemini_free' ? 'GEMINI' : 'LOCAL'}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-white">{idea.topic}</h3>
                <div className="rounded-lg border border-amber-400/20 bg-amber-500/[0.06] px-3 py-2">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-amber-400">2-Second Hook</p>
                  <p className="text-xs font-medium text-amber-100 mt-0.5">“{idea.hook}”</p>
                </div>
                <p className="text-[11px] text-slate-400">CTA: {idea.cta}</p>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => deleteIdea(idea.id)}
                  className="btn-ghost rounded-lg p-2 text-rose-400 hover:bg-rose-500/10"
                  aria-label="Delete idea"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleConvertToScript(idea)}
                  disabled={scriptingId === idea.id}
                  className="btn-emerald inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs"
                >
                  {scriptingId === idea.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <>
                      {idea.status === 'scripted' ? 'Re-Script' : 'Write Full Script'}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
