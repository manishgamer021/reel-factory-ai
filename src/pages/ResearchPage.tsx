import { useState } from 'react';
import { Compass, Plus, BookmarkCheck, ArrowUpRight, Sparkles } from 'lucide-react';
import type { ReelFormat } from '../types';
import { useApp } from '../store/AppContext';
import { COPYRIGHT_SAFE_SOURCES } from '../data/researchData';
import { fingerprint, uid } from '../lib/format';

export function ResearchPage() {
  const {
    accounts,
    activeAccountId,
    research,
    addResearch,
    markResearchSaved,
    addIdeas,
    setPage,
    notify,
  } = useApp();

  const [title, setTitle] = useState('');
  const [angle, setAngle] = useState('');
  const [format, setFormat] = useState<ReelFormat>('Educational');

  const filtered = activeAccountId === 'all' ? research : research.filter((r) => r.accountId === activeAccountId);
  const targetAccount = accounts.find((a) => a.id === activeAccountId) || accounts[0];

  const handleAddResearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !targetAccount) return;
    addResearch({
      id: uid('res'),
      accountId: targetAccount.id,
      title: title.trim(),
      angle: angle.trim() || 'Practical, high-save breakdown tailored to audience pain points',
      sourceNote: 'Added manually in AI Content Research',
      audiencePain: 'Curiosity / clarity gap',
      trendScore: 84,
      format,
    });
    setTitle('');
    setAngle('');
    notify(`Saved research topic for ${targetAccount.name}`, 'success');
  };

  const handleSaveToIdea = (item: typeof research[number]) => {
    addIdeas([
      {
        id: uid('idea'),
        accountId: item.accountId,
        topic: item.title,
        hook: `Stop scrolling — ${item.title.toLowerCase()} explained simply.`,
        format: item.format,
        angle: item.angle,
        cta: 'Save this breakdown for later.',
        status: 'new',
        engineSource: 'local_free',
        fingerprint: fingerprint(item.title),
        createdAt: new Date().toISOString(),
      },
    ]);
    markResearchSaved(item.id);
    notify('Promoted research topic to Idea Generator', 'success');
  };

  return (
    <div className="space-y-5">
      <div className="studio-card rounded-2xl p-4 sm:p-5">
        <div className="flex items-center gap-2 mb-3">
          <Compass className="h-4 w-4 text-amber-400" />
          <h2 className="text-sm font-bold text-white">Add Custom Research Note</h2>
        </div>
        <form onSubmit={handleAddResearch} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={`Topic idea for ${targetAccount?.name || 'selected page'}...`}
            className="studio-input rounded-xl px-3 py-2.5 text-sm sm:col-span-5"
          />
          <input
            value={angle}
            onChange={(e) => setAngle(e.target.value)}
            placeholder="Unique angle or audience hook"
            className="studio-input rounded-xl px-3 py-2.5 text-sm sm:col-span-4"
          />
          <select
            value={format}
            onChange={(e) => setFormat(e.target.value as ReelFormat)}
            className="studio-input rounded-xl px-3 py-2.5 text-sm sm:col-span-2"
          >
            {(['Educational', 'Motivational', 'Storytelling', 'Listicles', 'Facts', 'Cinematic', 'News explainers'] as ReelFormat[]).map((f) => (
              <option key={f} value={f}>{f}</option>
            ))}
          </select>
          <button type="submit" className="btn-primary inline-flex items-center justify-center gap-1 rounded-xl px-3 py-2.5 text-sm sm:col-span-1">
            <Plus className="h-4 w-4" />
            <span className="sm:hidden">Save Research</span>
          </button>
        </form>
      </div>

      {/* Topic Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {filtered.map((item) => {
          const acc = accounts.find((a) => a.id === item.accountId);
          return (
            <article key={item.id} className="studio-card rounded-2xl p-4 flex flex-col justify-between gap-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-slate-400">
                    {acc?.username || '@page'} · {item.format}
                  </span>
                  <span className="tabular rounded-md bg-emerald-500/15 border border-emerald-400/25 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-300">
                    Score {item.trendScore}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-white leading-snug">{item.title}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">{item.angle}</p>
                <p className="text-[11px] text-slate-500">Audience trigger: {item.audiencePain}</p>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-white/[0.06]">
                <span className="text-[10px] text-slate-500 truncate">{item.sourceNote}</span>
                {item.savedToIdeas ? (
                  <button
                    type="button"
                    onClick={() => setPage('ideas')}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 shrink-0"
                  >
                    <BookmarkCheck className="h-3.5 w-3.5" /> In Ideas
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleSaveToIdea(item)}
                    className="btn-ghost inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold shrink-0"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-amber-400" /> Save as Idea
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* Copyright-Safe Free Asset Library */}
      <section className="studio-card rounded-2xl p-4 sm:p-5">
        <h3 className="text-sm font-bold text-white mb-1">Copyright-Safe Free Stock Footage & Music Sources</h3>
        <p className="text-xs text-slate-400 mb-3">
          Never scrape copyrighted videos. Use these verified ₹0 licensed sources for B-roll and background beds.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {COPYRIGHT_SAFE_SOURCES.map((src) => (
            <a
              key={src.name}
              href={src.url}
              target={src.url.startsWith('http') ? '_blank' : undefined}
              rel={src.url.startsWith('http') ? 'noreferrer' : undefined}
              onClick={src.url === '#video' ? (e) => { e.preventDefault(); setPage('video'); } : undefined}
              className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3 hover:bg-white/[0.05] transition-colors"
            >
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-white">{src.name}</p>
                <p className="truncate text-[11px] text-slate-400">{src.type}</p>
              </div>
              <div className="flex items-center gap-1 text-[10px] font-mono text-emerald-300 shrink-0">
                {src.cost} <ArrowUpRight className="h-3.5 w-3.5" />
              </div>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
