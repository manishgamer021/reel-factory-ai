import { useState } from 'react';
import { Plus, Trash2, Edit3, Clock, CheckCircle2, X } from 'lucide-react';
import type { InstagramAccount } from '../types';
import { useApp } from '../store/AppContext';
import { uid } from '../lib/format';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const EMPTY_FORM: InstagramAccount = {
  id: '',
  name: '',
  username: '',
  niche: 'AI and Technology',
  brandIdentity: '',
  primaryColor: '#f59e0b',
  secondaryColor: '#0c1016',
  accentColor: '#10b981',
  contentTone: 'Crisp, educational, zero fluff',
  postingDays: ['Mon', 'Wed', 'Fri'],
  postingTime: '19:00',
  timezone: 'Asia/Kolkata',
  targetAudience: '',
  metaConnected: false,
  isDemo: false,
};

export function AccountsPage() {
  const { accounts, reels, upsertAccount, deleteAccount, setActiveAccountId, setPage } = useApp();
  const [editing, setEditing] = useState<InstagramAccount | null>(null);

  const openNew = () => setEditing({ ...EMPTY_FORM, id: uid('acc') });

  const saveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.name.trim() || !editing.username.trim()) return;
    upsertAccount({
      ...editing,
      username: editing.username.startsWith('@') ? editing.username.trim() : `@${editing.username.trim()}`,
    });
    setEditing(null);
  };

  const toggleDay = (day: string) => {
    if (!editing) return;
    const exists = editing.postingDays.includes(day);
    setEditing({
      ...editing,
      postingDays: exists ? editing.postingDays.filter((d) => d !== day) : [...editing.postingDays, day],
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">Manage Faceless Instagram Pages</h2>
          <p className="text-sm text-slate-400">
            Each page keeps its own brand colors, content tone, posting schedule, Reel history, and isolated analytics. Add unlimited pages.
          </p>
        </div>
        <button
          id="add-account-btn"
          type="button"
          onClick={openNew}
          className="btn-primary inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm shrink-0"
        >
          <Plus className="h-4 w-4" />
          Add Instagram Page
        </button>
      </div>

      {/* Add / Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4 backdrop-blur-xs">
          <form
            onSubmit={saveForm}
            className="studio-card w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">
                {accounts.some((a) => a.id === editing.id) ? 'Edit Instagram Page' : 'Add New Instagram Page'}
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 text-xs text-slate-300">
                Page Name *
                <input
                  required
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  placeholder="e.g. Daily Stoic"
                  className="studio-input w-full rounded-lg px-3 py-2 text-sm"
                />
              </label>
              <label className="space-y-1 text-xs text-slate-300">
                Instagram Username *
                <input
                  required
                  value={editing.username}
                  onChange={(e) => setEditing({ ...editing, username: e.target.value })}
                  placeholder="@daily.stoic"
                  className="studio-input w-full rounded-lg px-3 py-2 text-sm font-mono"
                />
              </label>
              <label className="space-y-1 text-xs text-slate-300 sm:col-span-2">
                Niche *
                <input
                  required
                  value={editing.niche}
                  onChange={(e) => setEditing({ ...editing, niche: e.target.value })}
                  placeholder="AI and Technology / Fitness / History / Motivation"
                  className="studio-input w-full rounded-lg px-3 py-2 text-sm"
                />
              </label>
              <label className="space-y-1 text-xs text-slate-300 sm:col-span-2">
                Brand Identity
                <input
                  value={editing.brandIdentity}
                  onChange={(e) => setEditing({ ...editing, brandIdentity: e.target.value })}
                  placeholder="Minimal dark visuals, calm authority, zero fluff"
                  className="studio-input w-full rounded-lg px-3 py-2 text-sm"
                />
              </label>
              <label className="space-y-1 text-xs text-slate-300 sm:col-span-2">
                Content Tone
                <input
                  value={editing.contentTone}
                  onChange={(e) => setEditing({ ...editing, contentTone: e.target.value })}
                  placeholder="Sharp, analytical, inspiring"
                  className="studio-input w-full rounded-lg px-3 py-2 text-sm"
                />
              </label>
              <label className="space-y-1 text-xs text-slate-300">
                Posting Time (IST)
                <input
                  type="time"
                  value={editing.postingTime}
                  onChange={(e) => setEditing({ ...editing, postingTime: e.target.value })}
                  className="studio-input w-full rounded-lg px-3 py-2 text-sm font-mono"
                />
              </label>
              <div className="space-y-1 text-xs text-slate-300">
                Brand Palette
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="color"
                    title="Primary color"
                    value={editing.primaryColor}
                    onChange={(e) => setEditing({ ...editing, primaryColor: e.target.value })}
                    className="h-9 w-12 cursor-pointer rounded border border-white/10 bg-transparent"
                  />
                  <input
                    type="color"
                    title="Accent color"
                    value={editing.accentColor}
                    onChange={(e) => setEditing({ ...editing, accentColor: e.target.value })}
                    className="h-9 w-12 cursor-pointer rounded border border-white/10 bg-transparent"
                  />
                  <input
                    type="color"
                    title="Background color"
                    value={editing.secondaryColor}
                    onChange={(e) => setEditing({ ...editing, secondaryColor: e.target.value })}
                    className="h-9 w-12 cursor-pointer rounded border border-white/10 bg-transparent"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs text-slate-300">Posting Days</p>
              <div className="flex flex-wrap gap-1.5">
                {DAYS.map((day) => {
                  const active = editing.postingDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => toggleDay(day)}
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold border ${
                        active
                          ? 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                          : 'bg-white/[0.03] border-white/10 text-slate-400'
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="btn-ghost rounded-xl px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button type="submit" className="btn-primary rounded-xl px-5 py-2 text-sm">
                Save Page
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Account Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {accounts.map((acc) => {
          const accReels = reels.filter((r) => r.accountId === acc.id);
          const approvedCount = accReels.filter((r) => r.approvalStatus === 'approved' || r.approvalStatus === 'published').length;
          return (
            <div key={acc.id} className="studio-card rounded-2xl overflow-hidden flex flex-col">
              <div className="h-1.5 w-full" style={{ backgroundColor: acc.primaryColor }} />
              <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="h-11 w-11 shrink-0 rounded-xl flex items-center justify-center text-sm font-extrabold text-[#090b0e]"
                        style={{ backgroundColor: acc.primaryColor }}
                      >
                        {acc.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <h3 className="truncate text-base font-bold text-white">{acc.name}</h3>
                        <p className="truncate font-mono text-xs text-slate-400">{acc.username}</p>
                      </div>
                    </div>
                    {acc.isDemo && (
                      <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                        DEMO
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed">{acc.brandIdentity || 'Custom brand workspace'}</p>
                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    <span className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-0.5 text-slate-300">
                      {acc.niche}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.03] px-2 py-0.5 text-slate-300 font-mono">
                      <Clock className="h-3 w-3" /> {acc.postingTime}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.03] px-2 py-0.5 text-slate-400">
                      {acc.postingDays.join(', ')}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <span className="text-[11px] text-slate-500">Palette:</span>
                    {[acc.primaryColor, acc.accentColor, acc.secondaryColor].map((c, i) => (
                      <span
                        key={`${c}-${i}`}
                        className="h-4 w-4 rounded-full border border-white/20"
                        style={{ backgroundColor: c }}
                        title={c}
                      />
                    ))}
                  </div>
                </div>

                <div className="space-y-3 pt-3 border-t border-white/[0.07]">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">
                      {accReels.length} {accReels.length === 1 ? 'reel' : 'reels'} · {approvedCount} approved
                    </span>
                    <span className={`inline-flex items-center gap-1 font-semibold ${acc.metaConnected ? 'text-emerald-400' : 'text-amber-300'}`}>
                      <CheckCircle2 className="h-3 w-3" />
                      {acc.metaConnected ? 'Meta OAuth' : 'Manual Mode'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveAccountId(acc.id);
                        setPage('ideas');
                      }}
                      className="btn-ghost flex-1 rounded-lg py-2 text-xs font-semibold"
                    >
                      Open Workspace
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditing(acc)}
                      aria-label={`Edit ${acc.name}`}
                      className="btn-ghost rounded-lg p-2"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    {accounts.length > 1 && (
                      <button
                        type="button"
                        onClick={() => deleteAccount(acc.id)}
                        aria-label={`Delete ${acc.name}`}
                        className="btn-ghost rounded-lg p-2 text-rose-400 hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
