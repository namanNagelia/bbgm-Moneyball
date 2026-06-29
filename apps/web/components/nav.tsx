'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

interface NavItem {
  href: string;
  label: string;
}

const PRIMARY: NavItem[] = [
  { href: '/',            label: 'Overview' },
  { href: '/players',     label: 'Players' },
  { href: '/teams',       label: 'Teams' },
  { href: '/free-agents', label: 'Free Agents' },
  { href: '/draft',       label: 'Draft' },
  { href: '/archetypes',  label: 'Archetypes' },
  { href: '/lineups',     label: 'Lineups' },
];

const SECONDARY: NavItem[] = [
  { href: '/import',   label: 'Import' },
  { href: '/settings', label: 'Settings' },
];

export function TopNav() {
  const pathname = usePathname() ?? '/';
  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname.startsWith(href);

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-bg/85 backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-[1400px] items-center gap-8 px-6 sm:px-10 lg:px-12">
        <Link
          href="/"
          className="flex items-center gap-2 text-sm font-semibold text-text-primary hover:text-accent transition-colors"
          aria-label="Home"
        >
          <span
            aria-hidden="true"
            className="flex h-6 w-6 items-center justify-center rounded-md border border-border-bright bg-surface-2 text-[11px] font-semibold text-accent"
          >
            M
          </span>
          BBGM Moneyball
        </Link>

        <nav className="hidden flex-1 items-center gap-1 md:flex">
          {PRIMARY.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={[
                  'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                  active
                    ? 'bg-surface-2 text-text-primary'
                    : 'text-text-secondary hover:bg-surface hover:text-text-primary',
                ].join(' ')}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-1 md:ml-0">
          {SECONDARY.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={[
                  'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                  active
                    ? 'bg-surface-2 text-text-primary'
                    : 'text-text-secondary hover:bg-surface hover:text-text-primary',
                ].join(' ')}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      </div>

      <nav className="flex overflow-x-auto border-t border-border px-6 py-2 md:hidden sm:px-10">
        {PRIMARY.map((item) => {
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={[
                'whitespace-nowrap rounded-md px-3 py-1 text-sm font-medium',
                active ? 'text-text-primary' : 'text-text-secondary',
              ].join(' ')}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}

export const SideNav = TopNav;
