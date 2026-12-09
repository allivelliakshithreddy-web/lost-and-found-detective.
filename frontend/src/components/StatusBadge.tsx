import { AgentStatus } from '../types';

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    Idle: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
    Processing: 'bg-blue-500/20 text-blue-300 border-blue-400/40 animate-pulse',
    Completed: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    'Needs Attention': 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    Failed: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    open: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
    analyzing: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
    matched: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
    verification_requested: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    verification_pending: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    verified_passed: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    verified_failed: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    recovered: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50',
    pending: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
    rejected: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    suspicious: 'bg-red-500/20 text-red-300 border-red-500/40',
    flagged: 'bg-red-500/20 text-red-300 border-red-500/40',
  };

  const label = status.replace(/_/g, ' ');
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium capitalize ${
        map[status as AgentStatus] || 'bg-slate-700/40 text-slate-300 border-slate-600'
      }`}
    >
      {label}
    </span>
  );
}
