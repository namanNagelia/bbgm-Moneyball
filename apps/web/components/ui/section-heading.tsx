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
        'flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between',
        className,
      ].join(' ')}
    >
      <div className="flex flex-col gap-1">
        {overline && (
          <span className="text-xs font-medium text-accent">{overline}</span>
        )}
        <h2 className="text-xl font-semibold text-text-primary">{title}</h2>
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
    <header className="mb-8 flex flex-col gap-3 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex flex-col gap-2">
        {overline && (
          <span className="text-xs font-medium text-accent">{overline}</span>
        )}
        <h1 className="text-2xl font-semibold text-text-primary sm:text-3xl">
          {title}
        </h1>
        {subtitle && (
          <p className="max-w-2xl text-sm text-text-secondary">{subtitle}</p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </header>
  );
}
