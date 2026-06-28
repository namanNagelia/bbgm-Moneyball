import type { ReactNode } from 'react';

interface StatBlockProps {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  tone?: 'default' | 'cyan' | 'amber' | 'positive' | 'negative';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const TONE: Record<NonNullable<StatBlockProps['tone']>, string> = {
  default:  'text-text-primary',
  cyan:     'text-cyan',
  amber:    'text-amber',
  positive: 'text-positive',
  negative: 'text-negative',
};

const SIZES = {
  sm: 'text-2xl',
  md: 'text-4xl',
  lg: 'text-5xl sm:text-6xl',
} as const;

export function StatBlock({
  label,
  value,
  sub,
  tone = 'default',
  size = 'md',
  className = '',
}: StatBlockProps) {
  return (
    <div className={['flex flex-col gap-1', className].join(' ')}>
      <span className="stat-label">{label}</span>
      <span
        className={[
          'font-mono font-medium leading-none tabular-nums',
          SIZES[size],
          TONE[tone],
        ].join(' ')}
      >
        {value}
      </span>
      {sub && (
        <span className="font-mono text-[11px] uppercase tracking-wider text-text-tertiary">
          {sub}
        </span>
      )}
    </div>
  );
}
