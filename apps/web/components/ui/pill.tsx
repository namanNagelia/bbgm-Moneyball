import type { ReactNode } from 'react';

type PillVariant =
  | 'default'
  | 'cyan'
  | 'amber'
  | 'positive'
  | 'negative'
  | 'outline';

interface PillProps {
  children: ReactNode;
  variant?: PillVariant;
  size?: 'xs' | 'sm';
  className?: string;
}

const VARIANTS: Record<PillVariant, string> = {
  default:  'border-border bg-surface-2 text-text-secondary',
  cyan:     'border-accent/30 bg-accent/10 text-accent',
  amber:    'border-amber/30 bg-amber/10 text-amber',
  positive: 'border-positive/30 bg-positive/10 text-positive',
  negative: 'border-negative/30 bg-negative/10 text-negative',
  outline:  'border-border bg-transparent text-text-secondary',
};

const SIZES = {
  xs: 'px-1.5 py-0.5 text-[10px]',
  sm: 'px-2 py-0.5 text-[11px]',
} as const;

export function Pill({
  children,
  variant = 'default',
  size = 'sm',
  className = '',
}: PillProps) {
  return (
    <span
      className={[
        'inline-flex items-center justify-center rounded-md border font-medium',
        VARIANTS[variant],
        SIZES[size],
        className,
      ].join(' ')}
    >
      {children}
    </span>
  );
}

const POS_VARIANTS: Record<string, PillVariant> = {
  PG: 'cyan',
  SG: 'cyan',
  G:  'cyan',
  SF: 'amber',
  GF: 'amber',
  F:  'amber',
  PF: 'positive',
  FC: 'positive',
  C:  'positive',
};

export function PositionPill({ pos }: { pos: string }) {
  const variant = POS_VARIANTS[pos.toUpperCase()] ?? 'default';
  return (
    <Pill variant={variant} size="xs">
      {pos.toUpperCase()}
    </Pill>
  );
}
