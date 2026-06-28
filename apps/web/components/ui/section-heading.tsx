import type { ReactNode } from 'react';

interface SectionHeadingProps {
  overline?: string;
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export function SectionHeading({
  overline,
  title,
  subtitle,
  actions,
  className = '',
}: SectionHeadingProps) {
  return (
    <div
      className={[
        'flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between',
        className,
      ].join(' ')}
    >
      <div className="flex flex-col gap-1">
        {overline && <span className="overline">{overline}</span>}
        <h2 className="font-display text-3xl font-semibold uppercase tracking-[0.04em] text-text-primary sm:text-4xl">
          {title}
        </h2>
        {subtitle && (
          <p className="text-sm text-text-secondary">{subtitle}</p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function PageHeading({
  overline,
  title,
  subtitle,
  actions,
}: SectionHeadingProps) {
  return (
    <header className="relative mb-10 flex flex-col gap-4 border-b border-border/60 pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex flex-col gap-2">
        {overline && (
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="h-px w-8 bg-cyan"
              style={{ boxShadow: '0 0 8px var(--color-cyan)' }}
            />
            <span className="overline">{overline}</span>
          </div>
        )}
        <h1 className="font-display text-4xl font-bold uppercase tracking-[0.02em] text-text-primary sm:text-5xl">
          {title}
        </h1>
        {subtitle && (
          <p className="max-w-2xl text-sm text-text-secondary sm:text-base">
            {subtitle}
          </p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </header>
  );
}
