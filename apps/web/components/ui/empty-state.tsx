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
        'relative flex flex-col items-center justify-center gap-3 border border-dashed border-border bg-surface/40 px-8 py-16 text-center',
        className,
      ].join(' ')}
    >
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan/40 to-transparent"
      />
      <h3 className="font-display text-2xl font-semibold uppercase tracking-[0.08em] text-text-primary">
        {title}
      </h3>
      {description && (
        <p className="max-w-md text-sm text-text-secondary">{description}</p>
      )}
      {cta && (
        <Link
          href={cta.href}
          className="mt-4 inline-flex items-center border border-cyan/60 bg-cyan/10 px-5 py-2 font-display text-xs font-semibold uppercase tracking-[0.2em] text-cyan transition-all hover:bg-cyan/20 hover:glow-cyan-subtle"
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
