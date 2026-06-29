import type { ReactNode } from 'react';

interface CardProps {
  children: ReactNode;
  className?: string;
  glow?: boolean;
  stripe?: 'cyan' | 'amber' | 'positive' | 'negative' | string;
  stripeColor?: string;
}

export function Card({ children, className = '' }: CardProps) {
  return (
    <div
      className={[
        'rounded-lg border border-border bg-surface',
        className,
      ].join(' ')}
    >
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
        'flex items-center justify-between border-b border-border px-5 py-3',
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
        'text-sm font-semibold text-text-primary',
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
