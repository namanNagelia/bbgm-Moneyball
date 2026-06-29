import type { ReactNode } from 'react';
import { InfoTooltip } from './info-tooltip';

interface StatBlockProps {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  hint?: ReactNode;
  tone?: 'default' | 'cyan' | 'amber' | 'positive' | 'negative';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const TONE: Record<NonNullable<StatBlockProps['tone']>, string> = {
  default:  'text-text-primary',
  cyan:     'text-accent',
  amber:    'text-amber',
  positive: 'text-positive',
  negative: 'text-negative',
};

const SIZES = {
  sm: 'text-xl',
  md: 'text-2xl',
  lg: 'text-3xl sm:text-4xl',
} as const;

export function StatBlock({
  label,
  value,
  sub,
  hint,
  tone = 'default',
  size = 'md',
  className = '',
}: StatBlockProps) {
  return (
    <div className={['flex flex-col gap-1', className].join(' ')}>
      <span className="flex items-center gap-1.5 text-xs text-text-secondary">
        {label}
        {hint && <InfoTooltip>{hint}</InfoTooltip>}
      </span>
      <span
        className={[
          'font-mono font-medium leading-tight tabular-nums',
          SIZES[size],
          TONE[tone],
        ].join(' ')}
      >
        {value}
      </span>
      {sub && (
        <span className="text-xs text-text-tertiary">{sub}</span>
      )}
    </div>
  );
}
