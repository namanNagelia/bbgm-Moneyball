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
  default:
    'border-border bg-surface-2/80 text-text-secondary',
  cyan:
    'border-cyan/40 bg-cyan/10 text-cyan',
  amber:
    'border-amber/40 bg-amber/10 text-amber',
  positive:
    'border-positive/30 bg-positive/10 text-positive',
  negative:
    'border-negative/30 bg-negative/10 text-negative',
  outline:
    'border-border-bright bg-transparent text-text-secondary',
};

const SIZES = {
  xs: 'px-1.5 py-px text-[9px] tracking-[0.18em]',
  sm: 'px-2 py-0.5 text-[10px] tracking-[0.18em]',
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
        'inline-flex items-center justify-center border font-display font-semibold uppercase',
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
