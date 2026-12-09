import { ConfidenceLevel } from '../types';

export function ConfidenceBadge({ level, score }: { level: ConfidenceLevel; score?: number }) {
  const styles: Record<ConfidenceLevel, string> = {
    'Very Strong Match': 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
    'Strong Match': 'bg-blue-500/15 text-blue-300 border-blue-500/40',
    'Possible Match': 'bg-violet-500/15 text-violet-300 border-violet-500/40',
    'Weak Match': 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
        styles[level] || styles['Possible Match']
      }`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {typeof score === 'number' ? `${score}% · ` : ''}
      {level}
    </span>
  );
}
