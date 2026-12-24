import { CheckCircle2, AlertTriangle, XCircle, Info } from 'lucide-react';
import { useApp } from '../store/AppContext';

export function Toast() {
  const { toast } = useApp();
  if (!toast) return null;

  const styles = {
    success: 'border-emerald-400/35 bg-[#0c1d17] text-emerald-200',
    warning: 'border-amber-400/35 bg-[#1e1609] text-amber-200',
    error: 'border-rose-400/35 bg-[#220c12] text-rose-200',
    info: 'border-sky-400/35 bg-[#0c1824] text-sky-200',
  }[toast.tone];

  const Icon = {
    success: CheckCircle2,
    warning: AlertTriangle,
    error: XCircle,
    info: Info,
  }[toast.tone];

  return (
    <div className="fixed bottom-20 left-4 right-4 z-50 mx-auto max-w-md lg:bottom-6 lg:left-auto lg:right-6 animate-fade-in">
      <div className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm font-medium shadow-2xl ${styles}`}>
        <Icon className="h-4 w-4 shrink-0" />
        <span className="leading-snug">{toast.text}</span>
      </div>
    </div>
  );
}
