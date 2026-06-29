import type { ReactNode } from 'react';
import Link from 'next/link';

interface EmptyStateProps {
  title: string;
  description?: string;
  cta?: { href: string; label: string };
  children?: ReactNode;
  className?: string;
}

export function EmptyState({
  title,
  description,
  cta,
  children,
  className = '',
}: EmptyStateProps) {
  return (
    <div
      className={[
        'flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border bg-surface/40 px-8 py-16 text-center',
        className,
      ].join(' ')}
    >
      <h3 className="text-lg font-semibold text-text-primary">{title}</h3>
      {description && (
        <p className="max-w-md text-sm text-text-secondary">{description}</p>
      )}
      {cta && (
        <Link
          href={cta.href}
          className="mt-3 inline-flex items-center rounded-md border border-accent bg-accent px-4 py-2 text-sm font-medium text-bg transition-colors hover:bg-accent-bright"
        >
          {cta.label}
          <span aria-hidden="true" className="ml-2">
            →
          </span>
        </Link>
      )}
      {children}
    </div>
  );
}
