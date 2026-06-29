import type { ReactNode } from 'react';

interface InfoTooltipProps {
  children: ReactNode;
  side?: 'top' | 'bottom' | 'left' | 'right';
  iconSize?: number;
  className?: string;
}

const SIDES: Record<NonNullable<InfoTooltipProps['side']>, string> = {
  top:    'bottom-full left-1/2 mb-2 -translate-x-1/2',
  bottom: 'top-full left-1/2 mt-2 -translate-x-1/2',
  left:   'right-full top-1/2 mr-2 -translate-y-1/2',
  right:  'left-full top-1/2 ml-2 -translate-y-1/2',
};

export function InfoTooltip({
  children,
  side = 'top',
  iconSize = 14,
  className = '',
}: InfoTooltipProps) {
  return (
    <span
      className={[
        'group relative inline-flex cursor-help items-center justify-center',
        className,
      ].join(' ')}
      tabIndex={0}
    >
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="text-text-tertiary transition-colors group-hover:text-accent group-focus:text-accent"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="10" />
        <path d="M12 16v-4" />
        <path d="M12 8h.01" />
      </svg>
      <span className="sr-only">More info</span>
      <span
        role="tooltip"
        className={[
          'pointer-events-none absolute z-50 hidden w-64 rounded-md border border-border-bright bg-surface-3 px-3 py-2 text-xs leading-relaxed text-text-primary shadow-lg group-hover:block group-focus:block',
          SIDES[side],
        ].join(' ')}
      >
        {children}
      </span>
    </span>
  );
}
