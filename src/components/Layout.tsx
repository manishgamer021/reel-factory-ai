import { useState } from 'react';
import {
  LayoutDashboard,
  Users,
  Compass,
  Lightbulb,
  FileText,
  Mic,
  Clapperboard,
  CalendarDays,
  ShieldCheck,
  Send,
  BarChart3,
  Settings,
  Menu,
  X,
  Film,
  ChevronDown,
} from 'lucide-react';
import type { PageId } from '../types';
import { useApp } from '../store/AppContext';

export const NAV_ITEMS: { id: PageId; label: string; shortLabel: string; group: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', group: 'Overview', icon: LayoutDashboard },
  { id: 'accounts', label: 'Instagram Accounts', shortLabel: 'Pages', group: 'Overview', icon: Users },
  { id: 'research', label: 'AI Content Research', shortLabel: 'Research', group: 'Create', icon: Compass },
  { id: 'ideas', label: 'Idea Generator', shortLabel: 'Ideas', group: 'Create', icon: Lightbulb },
  { id: 'scripts', label: 'Script Studio', shortLabel: 'Scripts', group: 'Create', icon: FileText },
  { id: 'voiceover', label: 'Voiceover Studio', shortLabel: 'Voice', group: 'Produce', icon: Mic },
  { id: 'video', label: 'Video Production', shortLabel: 'Video', group: 'Produce', icon: Clapperboard },
  { id: 'calendar', label: 'Content Calendar', shortLabel: 'Calendar', group: 'Ship', icon: CalendarDays },
  { id: 'approval', label: 'Approval Center', shortLabel: 'Approve', group: 'Ship', icon: ShieldCheck },
  { id: 'queue', label: 'Publishing Queue', shortLabel: 'Queue', group: 'Ship', icon: Send },
  { id: 'analytics', label: 'Analytics', shortLabel: 'Stats', group: 'Measure', icon: BarChart3 },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', group: 'Measure', icon: Settings },
];

const GROUPS = ['Overview', 'Create', 'Produce', 'Ship', 'Measure'];

export function Layout({ children }: { children: React.ReactNode }) {
  const {
    page,
    setPage,
    accounts,
    activeAccountId,
    setActiveAccountId,
    pendingApprovalCount,
    serverStatus,
  } = useApp();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const currentNav = NAV_ITEMS.find((n) => n.id === page) || NAV_ITEMS[0];

  const handleNav = (id: PageId) => {
    setPage(id);
    setDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  return (
    <div className="min-h-dvh flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:sticky lg:top-0 lg:h-dvh border-r border-white/[0.07] bg-[#0b0e13]">
        <div className="flex items-center gap-2.5 px-5 py-4 border-b border-white/[0.06]">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 border border-amber-400/25">
            <Film className="h-5 w-5 text-amber-400" />
          </div>
          <div className="min-w-0">
            <p className="text-[13px] font-extrabold tracking-tight text-white">REEL FACTORY AI</p>
            <p className="font-mono text-[10px] text-emerald-400">₹0 Mode · Approval Locked</p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-2.5">
          {GROUPS.map((group) => (
            <div key={group}>
              <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                {group}
              </p>
              <div className="space-y-0.5">
                {NAV_ITEMS.filter((item) => item.group === group).map((item) => {
                  const Icon = item.icon;
                  const active = page === item.id;
                  return (
                    <button
                      key={item.id}
                      id={`nav-${item.id}`}
                      type="button"
                      onClick={() => handleNav(item.id)}
                      className={`w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium transition-colors ${
                        active
                          ? 'bg-amber-500/12 text-amber-300 border border-amber-400/20'
                          : 'text-slate-400 hover:bg-white/[0.045] hover:text-slate-100 border border-transparent'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-amber-400' : 'text-slate-500'}`} />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.id === 'approval' && pendingApprovalCount > 0 && (
                        <span className="tabular rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-[#090b0e]">
                          {pendingApprovalCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-white/[0.06] p-3.5 text-[11px] text-slate-400 space-y-1.5">
          <div className="flex items-center justify-between">
            <span>Backend Engine</span>
            <span className={serverStatus.online ? 'text-emerald-400 font-semibold' : 'text-amber-300 font-semibold'}>
              {serverStatus.online ? 'Connected' : 'Browser Mode'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>FFmpeg 1080×1920</span>
            <span className={serverStatus.ffmpeg.available ? 'text-emerald-400 font-mono' : 'text-slate-500 font-mono'}>
              {serverStatus.ffmpeg.available ? 'READY' : 'Canvas'}
            </span>
          </div>
        </div>
      </aside>

      {/* Main Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Sticky Top Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-white/[0.07] bg-[#090b0e]/90 px-4 py-3 backdrop-blur-md lg:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-200 lg:hidden"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-[15px] font-bold tracking-tight text-white lg:text-lg">
                {currentNav.label}
              </h1>
              <p className="hidden text-[11px] text-slate-400 sm:block">
                Mandatory human approval enforced before any Instagram publish
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Active Account Switcher */}
            <div className="relative">
              <select
                id="account-switcher"
                aria-label="Filter active Instagram account"
                value={activeAccountId}
                onChange={(e) => setActiveAccountId(e.target.value)}
                className="studio-input appearance-none rounded-lg py-2 pl-2.5 pr-7 text-xs font-semibold max-w-[148px] sm:max-w-[200px] truncate"
              >
                <option value="all">All Pages ({accounts.length})</option>
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            </div>

            {/* Quick Approval Button */}
            <button
              type="button"
              onClick={() => handleNav('approval')}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-amber-400/25 bg-amber-500/10 px-2.5 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/18"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span className="tabular">{pendingApprovalCount} Pending</span>
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 py-4 pb-24 lg:px-6 lg:py-6 lg:pb-8 animate-fade-in">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation (5 Core Tabs) */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-white/[0.08] bg-[#0b0e13]/95 backdrop-blur-md safe-bottom lg:hidden">
        <div className="grid grid-cols-5 px-1 pt-1.5">
          {(
            [
              { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
              { id: 'ideas', label: 'Ideas', icon: Lightbulb },
              { id: 'video', label: 'Studio', icon: Clapperboard },
              { id: 'approval', label: 'Approve', icon: ShieldCheck },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = page === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleNav(tab.id)}
                className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-lg text-[10px] font-semibold transition-colors ${
                  active ? 'text-amber-400' : 'text-slate-400'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{tab.label}</span>
                {tab.id === 'approval' && pendingApprovalCount > 0 && (
                  <span className="tabular absolute right-3 top-1 rounded-full bg-amber-500 px-1.5 text-[9px] font-bold text-[#090b0e]">
                    {pendingApprovalCount}
                  </span>
                )}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-lg text-[10px] font-semibold text-slate-400"
          >
            <Menu className="h-5 w-5" />
            <span>All (12)</span>
          </button>
        </div>
      </nav>

      {/* Mobile Slide-Over Drawer (All 12 Pages) */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
          />
          <div className="relative z-10 flex h-full w-72 max-w-[82vw] flex-col border-r border-white/10 bg-[#0c1016] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3.5">
              <div className="flex items-center gap-2">
                <Film className="h-5 w-5 text-amber-400" />
                <span className="text-sm font-extrabold text-white">REEL FACTORY AI</span>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/5 text-slate-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = page === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    className={`flex w-full min-h-[44px] items-center justify-between rounded-lg px-3 text-sm font-medium ${
                      active
                        ? 'bg-amber-500/15 text-amber-300 border border-amber-400/25'
                        : 'text-slate-300 hover:bg-white/5'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </span>
                    {item.id === 'approval' && pendingApprovalCount > 0 && (
                      <span className="tabular rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-[#090b0e]">
                        {pendingApprovalCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
