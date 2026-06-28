import type { ReactNode } from 'react';

interface CardProps {
  children: ReactNode;
  className?: string;
  glow?: boolean;
  stripe?: 'cyan' | 'amber' | 'positive' | 'negative' | string;
  stripeColor?: string;
}

const STRIPE_COLORS: Record<string, string> = {
  cyan: 'var(--color-cyan)',
  amber: 'var(--color-amber)',
  positive: 'var(--color-positive)',
  negative: 'var(--color-negative)',
};

export function Card({
  children,
  className = '',
  glow = false,
  stripe,
  stripeColor,
}: CardProps) {
  const resolvedStripe =
    stripeColor ?? (stripe ? STRIPE_COLORS[stripe] ?? stripe : undefined);

  return (
    <div
      className={[
        'relative overflow-hidden border border-border bg-surface/70 backdrop-blur-sm',
        glow ? 'glow-cyan-subtle' : '',
        className,
      ].join(' ')}
    >
      {resolvedStripe && (
        <div
          aria-hidden="true"
          className="absolute left-0 top-0 h-full w-[3px]"
          style={{
            background: `linear-gradient(to bottom, ${resolvedStripe}, transparent)`,
          }}
        />
      )}
      {children}
    </div>
  );
}

export function CardHeader({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={[
        'flex items-center justify-between border-b border-border/60 px-5 py-3',
        className,
      ].join(' ')}
    >
      {children}
    </div>
  );
}

export function CardTitle({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <h3
      className={[
        'font-display text-[13px] font-semibold uppercase tracking-[0.18em] text-text-primary',
        className,
      ].join(' ')}
    >
      {children}
    </h3>
  );
}

export function CardBody({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={['px-5 py-4', className].join(' ')}>{children}</div>;
}
