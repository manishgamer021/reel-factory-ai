import type { ApprovalStatus } from '../types';

const STATUS_MAP: Record<ApprovalStatus, { label: string; cls: string }> = {
  draft: {
    label: 'Draft',
    cls: 'bg-slate-500/15 text-slate-300 border-slate-400/20',
  },
  pending_review: {
    label: 'Needs Approval',
    cls: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
  },
  approved: {
    label: 'Approved',
    cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
  },
  rejected: {
    label: 'Rejected',
    cls: 'bg-rose-500/15 text-rose-300 border-rose-400/30',
  },
  published: {
    label: 'Published',
    cls: 'bg-sky-500/15 text-sky-300 border-sky-400/30',
  },
};

export function StatusBadge({ status }: { status: ApprovalStatus }) {
  const cfg = STATUS_MAP[status] || STATUS_MAP.draft;
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold tracking-wide whitespace-nowrap ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}
