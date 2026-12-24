import { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { StatusBadge } from '../components/StatusBadge';

export function CalendarPage() {
  const { reels, accounts, activeAccountId, setSelectedReelId, setPage } = useApp();
  const [cursor, setCursor] = useState(() => new Date());

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const filtered = useMemo(
    () => (activeAccountId === 'all' ? reels : reels.filter((r) => r.accountId === activeAccountId)),
    [reels, activeAccountId]
  );

  const cells = Array.from({ length: firstDay + daysInMonth }, (_, idx) => {
    if (idx < firstDay) return null;
    return idx - firstDay + 1;
  });

  const reelsOnDay = (day: number) =>
    filtered.filter((r) => {
      if (!r.scheduledFor) return false;
      const d = new Date(r.scheduledFor);
      return d.getFullYear() === year && d.getMonth() === month && d.getDate() === day;
    });

  return (
    <div className="space-y-4">
      <div className="studio-card rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-4.5 w-4.5 text-amber-400" />
          <h2 className="text-base font-bold text-white">
            {cursor.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
          </h2>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => setCursor(new Date(year, month - 1, 1))}
            className="btn-ghost rounded-lg p-2"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setCursor(new Date())}
            className="btn-ghost rounded-lg px-3 py-1.5 text-xs font-semibold"
          >
            Today
          </button>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => setCursor(new Date(year, month + 1, 1))}
            className="btn-ghost rounded-lg p-2"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Responsive Calendar Grid (scrolls gracefully on narrow phones) */}
      <div className="studio-card rounded-2xl p-3 sm:p-4 overflow-x-auto">
        <div className="min-w-[540px]">
          <div className="grid grid-cols-7 gap-1.5 mb-2 text-center font-mono text-[10px] uppercase tracking-wider text-slate-500">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {cells.map((day, idx) => {
              if (!day) return <div key={`empty-${idx}`} className="min-h-[78px]" />;
              const items = reelsOnDay(day);
              const isToday =
                day === new Date().getDate() &&
                month === new Date().getMonth() &&
                year === new Date().getFullYear();

              return (
                <div
                  key={day}
                  className={`min-h-[82px] rounded-xl border p-1.5 space-y-1 ${
                    isToday ? 'border-amber-400/45 bg-amber-500/[0.06]' : 'border-white/[0.06] bg-white/[0.015]'
                  }`}
                >
                  <p className={`font-mono text-[11px] font-semibold ${isToday ? 'text-amber-300' : 'text-slate-400'}`}>
                    {day}
                  </p>
                  {items.map((r) => {
                    const acc = accounts.find((a) => a.id === r.accountId);
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => {
                          setSelectedReelId(r.id);
                          setPage(r.approvalStatus === 'pending_review' ? 'approval' : 'scripts');
                        }}
                        className="block w-full truncate rounded-md px-1.5 py-1 text-left text-[10px] font-semibold text-white bg-white/[0.06] hover:bg-white/[0.12] border-l-2"
                        style={{ borderLeftColor: acc?.primaryColor || '#f59e0b' }}
                        title={r.title}
                      >
                        {r.title}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Upcoming List (Ultra-scannable on Android) */}
      <section className="studio-card rounded-2xl p-4 space-y-2.5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">Upcoming Schedule</h3>
        {filtered.length === 0 ? (
          <p className="text-xs text-slate-500">No Reels scheduled yet.</p>
        ) : (
          filtered.map((r) => {
            const acc = accounts.find((a) => a.id === r.accountId);
            return (
              <div
                key={r.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-white">{r.title}</p>
                  <p className="font-mono text-[10px] text-slate-400">
                    {acc?.username} · {r.scheduledFor ? new Date(r.scheduledFor).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : 'Unscheduled'}
                  </p>
                </div>
                <StatusBadge status={r.approvalStatus} />
              </div>
            );
          })
        )}
      </section>
    </div>
  );
}
