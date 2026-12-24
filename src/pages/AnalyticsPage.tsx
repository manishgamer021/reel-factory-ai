import { useMemo, useState } from 'react';
import { BarChart3, Plus, Trash2, RotateCcw, TrendingUp, Award, AlertCircle, X } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import type { AnalyticsEntry, ReelFormat } from '../types';
import { useApp } from '../store/AppContext';
import { calcEngagementRate, fmtNum, uid } from '../lib/format';

export function AnalyticsPage() {
  const {
    accounts,
    analytics,
    activeAccountId,
    addAnalyticsEntry,
    clearDemoAnalytics,
    restoreDemoAnalytics,
  } = useApp();

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    accountId: accounts[0]?.id || '',
    topic: '',
    format: 'Educational' as ReelFormat,
    views: 0,
    reach: 0,
    likes: 0,
    comments: 0,
    shares: 0,
    saves: 0,
    avgWatchTimeSec: 0,
    followerGrowth: 0,
  });

  const rows = useMemo(
    () => (activeAccountId === 'all' ? analytics : analytics.filter((a) => a.accountId === activeAccountId)),
    [analytics, activeAccountId]
  );

  const hasDemo = rows.some((r) => r.source === 'demo_sample');

  const summary = useMemo(() => {
    const totals = rows.reduce(
      (acc, r) => ({
        views: acc.views + r.views,
        reach: acc.reach + r.reach,
        likes: acc.likes + r.likes,
        comments: acc.comments + r.comments,
        shares: acc.shares + r.shares,
        saves: acc.saves + r.saves,
        followers: acc.followers + r.followerGrowth,
        watchSum: acc.watchSum + r.avgWatchTimeSec,
      }),
      { views: 0, reach: 0, likes: 0, comments: 0, shares: 0, saves: 0, followers: 0, watchSum: 0 }
    );
    const engRate = rows.length
      ? rows.reduce((sum, r) => sum + calcEngagementRate(r), 0) / rows.length
      : 0;
    const avgWatch = rows.length ? totals.watchSum / rows.length : 0;
    return { ...totals, engRate, avgWatch };
  }, [rows]);

  const byFormat = useMemo(() => {
    const map = new Map<string, { format: string; views: number; saves: number; erSum: number; count: number }>();
    rows.forEach((r) => {
      const cur = map.get(r.format) || { format: r.format, views: 0, saves: 0, erSum: 0, count: 0 };
      cur.views += r.views;
      cur.saves += r.saves;
      cur.erSum += calcEngagementRate(r);
      cur.count += 1;
      map.set(r.format, cur);
    });
    return Array.from(map.values()).map((x) => ({
      format: x.format,
      views: x.views,
      saves: x.saves,
      avgER: Number((x.erSum / x.count).toFixed(1)),
    }));
  }, [rows]);

  const bestFormat = [...byFormat].sort((a, b) => b.avgER - a.avgER)[0];
  const topTopic = [...rows].sort((a, b) => b.views - a.views)[0];

  const handleLogReal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.topic.trim()) return;
    const entry: AnalyticsEntry = {
      id: uid('an'),
      accountId: form.accountId || accounts[0]?.id || '',
      topic: form.topic.trim(),
      format: form.format,
      date: new Date().toISOString().slice(0, 10),
      views: Number(form.views) || 0,
      reach: Number(form.reach) || 0,
      likes: Number(form.likes) || 0,
      comments: Number(form.comments) || 0,
      shares: Number(form.shares) || 0,
      saves: Number(form.saves) || 0,
      avgWatchTimeSec: Number(form.avgWatchTimeSec) || 0,
      followerGrowth: Number(form.followerGrowth) || 0,
      source: 'manual',
    };
    addAnalyticsEntry(entry);
    setModalOpen(false);
    setForm({ ...form, topic: '', views: 0, reach: 0, likes: 0, comments: 0, shares: 0, saves: 0, avgWatchTimeSec: 0, followerGrowth: 0 });
  };

  return (
    <div className="space-y-4">
      {/* Honesty Banner */}
      <div className={`rounded-2xl border p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
        hasDemo
          ? 'border-amber-400/25 bg-amber-500/[0.06]'
          : 'border-emerald-400/25 bg-emerald-500/[0.06]'
      }`}>
        <div className="flex items-start gap-2.5">
          <AlertCircle className={`h-4 w-4 shrink-0 mt-0.5 ${hasDemo ? 'text-amber-400' : 'text-emerald-400'}`} />
          <p className="text-xs text-slate-200 leading-snug">
            {hasDemo ? (
              <>
                <strong>Sample Demo Data Active:</strong> Seeded metrics below are labeled <code>SAMPLE</code> for previewing reports. Clear them anytime to track 100% real Instagram insights.
              </>
            ) : (
              <>
                <strong>Real Metrics Only:</strong> Zero fabricated analytics. Log real figures from your Android Instagram Insights or sync via Meta Graph API.
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          {hasDemo ? (
            <button type="button" onClick={clearDemoAnalytics} className="btn-ghost inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs">
              <Trash2 className="h-3.5 w-3.5" /> Clear Sample Data
            </button>
          ) : (
            <button type="button" onClick={restoreDemoAnalytics} className="btn-ghost inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs">
              <RotateCcw className="h-3.5 w-3.5" /> Load Sample Preview
            </button>
          )}
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="btn-primary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs"
          >
            <Plus className="h-3.5 w-3.5" /> Log Real Insight
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'Views', value: fmtNum(summary.views) },
          { label: 'Reach', value: fmtNum(summary.reach) },
          { label: 'Engagement Rate', value: `${summary.engRate.toFixed(1)}%` },
          { label: 'Follower Growth', value: `+${fmtNum(summary.followers)}` },
          { label: 'Likes', value: fmtNum(summary.likes) },
          { label: 'Comments', value: fmtNum(summary.comments) },
          { label: 'Shares / Saves', value: `${fmtNum(summary.shares)} / ${fmtNum(summary.saves)}` },
          { label: 'Avg Watch Time', value: `${summary.avgWatch.toFixed(1)}s` },
        ].map((k) => (
          <div key={k.label} className="studio-card rounded-2xl p-3.5">
            <p className="text-[11px] text-slate-400">{k.label}</p>
            <p className="tabular mt-1 text-xl font-extrabold text-white">{k.value}</p>
          </div>
        ))}
      </div>

      {rows.length === 0 ? (
        <div className="studio-card rounded-2xl p-10 text-center text-slate-400 space-y-2">
          <BarChart3 className="mx-auto h-7 w-7 text-slate-600" />
          <p className="text-sm font-semibold text-white">No real analytics recorded yet</p>
          <p className="text-xs">Post your first Reel, then tap <strong>Log Real Insight</strong> from Instagram Insights on Android.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 studio-card rounded-2xl p-4 sm:p-5">
              <h3 className="text-sm font-bold text-white mb-3">Views by Format</h3>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={byFormat}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                    <XAxis dataKey="format" stroke="#64748b" fontSize={11} />
                    <YAxis stroke="#64748b" fontSize={11} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#10141a', borderColor: 'rgba(255,255,255,0.12)', borderRadius: 10, fontSize: 12 }}
                    />
                    <Bar dataKey="views" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="saves" fill="#10b981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 studio-card rounded-2xl p-4 sm:p-5 space-y-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-emerald-400" /> Weekly Report & Next Moves
              </h3>
              {bestFormat && (
                <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/[0.06] p-3">
                  <p className="font-mono text-[10px] uppercase text-emerald-300 flex items-center gap-1">
                    <Award className="h-3.5 w-3.5" /> Best-Performing Format
                  </p>
                  <p className="text-sm font-bold text-white mt-0.5">{bestFormat.format} · {bestFormat.avgER}% avg ER</p>
                  <p className="text-xs text-slate-300 mt-1">
                    Double down on {bestFormat.format.toLowerCase()} scripts next week with crisp 2-second hooks.
                  </p>
                </div>
              )}
              {topTopic && (
                <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
                  <p className="font-mono text-[10px] uppercase text-amber-300">Top Topic</p>
                  <p className="text-sm font-bold text-white mt-0.5">{topTopic.topic}</p>
                  <p className="text-xs text-slate-400 mt-1">
                    {fmtNum(topTopic.views)} views · {fmtNum(topTopic.saves)} saves — create a Part 2 sequel angle.
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="studio-card rounded-2xl overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="border-b border-white/[0.07] font-mono text-[10px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Topic</th>
                  <th className="px-3 py-3">Format</th>
                  <th className="px-3 py-3 text-right">Views</th>
                  <th className="px-3 py-3 text-right">Saves</th>
                  <th className="px-3 py-3 text-right">ER %</th>
                  <th className="px-4 py-3 text-right">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-3 font-semibold text-white">{r.topic}</td>
                    <td className="px-3 py-3 text-slate-400">{r.format}</td>
                    <td className="tabular px-3 py-3 text-right text-slate-200">{fmtNum(r.views)}</td>
                    <td className="tabular px-3 py-3 text-right text-slate-200">{fmtNum(r.saves)}</td>
                    <td className="tabular px-3 py-3 text-right text-emerald-300 font-semibold">{calcEngagementRate(r).toFixed(1)}%</td>
                    <td className="px-4 py-3 text-right">
                      <span className={`rounded px-1.5 py-0.5 font-mono text-[9px] ${
                        r.source === 'demo_sample' ? 'bg-amber-500/15 text-amber-300' : 'bg-emerald-500/15 text-emerald-300'
                      }`}>
                        {r.source === 'demo_sample' ? 'SAMPLE' : r.source === 'manual' ? 'MANUAL' : 'META API'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Manual Real Insight Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4 backdrop-blur-xs">
          <form onSubmit={handleLogReal} className="studio-card w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Log Real Instagram Insights</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 text-slate-400 hover:bg-white/10 rounded-lg">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs text-slate-300">
              <label className="col-span-2 space-y-1">
                Topic
                <input required value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} className="studio-input w-full rounded-lg px-3 py-2 text-sm" />
              </label>
              <label className="space-y-1">
                Account
                <select value={form.accountId} onChange={(e) => setForm({ ...form, accountId: e.target.value })} className="studio-input w-full rounded-lg px-2 py-2 text-xs">
                  {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </label>
              <label className="space-y-1">
                Format
                <select value={form.format} onChange={(e) => setForm({ ...form, format: e.target.value as ReelFormat })} className="studio-input w-full rounded-lg px-2 py-2 text-xs">
                  {(['Educational', 'Motivational', 'Storytelling', 'Listicles', 'Facts', 'Cinematic', 'News explainers'] as ReelFormat[]).map((f) => <option key={f}>{f}</option>)}
                </select>
              </label>
              {(['views', 'reach', 'likes', 'comments', 'shares', 'saves', 'avgWatchTimeSec', 'followerGrowth'] as const).map((field) => (
                <label key={field} className="space-y-1 capitalize">
                  {field === 'avgWatchTimeSec' ? 'Avg Watch (s)' : field === 'followerGrowth' ? 'New Followers' : field}
                  <input
                    type="number"
                    min={0}
                    step={field === 'avgWatchTimeSec' ? '0.1' : '1'}
                    value={form[field]}
                    onChange={(e) => setForm({ ...form, [field]: Number(e.target.value) })}
                    className="studio-input w-full rounded-lg px-3 py-1.5 text-xs font-mono"
                  />
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="btn-ghost rounded-xl px-4 py-2 text-xs">Cancel</button>
              <button type="submit" className="btn-emerald rounded-xl px-4 py-2 text-xs">Save Real Metrics</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
