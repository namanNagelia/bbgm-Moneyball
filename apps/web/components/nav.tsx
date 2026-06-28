'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

interface NavItem {
  href: string;
  label: string;
  group: 'main' | 'data' | 'tools';
}

const NAV: NavItem[] = [
  { href: '/',            label: 'Dashboard',   group: 'main' },
  { href: '/import',      label: 'Import',      group: 'main' },
  { href: '/players',     label: 'Players',     group: 'data' },
  { href: '/teams',       label: 'Teams',       group: 'data' },
  { href: '/free-agents', label: 'Free Agents', group: 'data' },
  { href: '/draft',       label: 'Draft',       group: 'data' },
  { href: '/archetypes',  label: 'Archetypes',  group: 'data' },
  { href: '/lineups',     label: 'Lineups',     group: 'tools' },
  { href: '/settings',    label: 'Settings',    group: 'tools' },
];

const GROUPS: { key: NavItem['group']; label: string }[] = [
  { key: 'main',  label: 'Main' },
  { key: 'data',  label: 'Data' },
  { key: 'tools', label: 'Tools' },
];

export function SideNav() {
  const pathname = usePathname();

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname?.startsWith(href) ?? false;

  return (
    <nav className="flex h-full w-56 shrink-0 flex-col gap-6 border-r border-border bg-surface px-4 py-6 text-sm">
      <Link
        href="/"
        className="text-base font-semibold tracking-tight text-text-primary hover:text-accent transition-colors"
      >
        BBGM Moneyball
      </Link>

      <div className="flex flex-col gap-6">
        {GROUPS.map(({ key, label }) => {
          const items = NAV.filter((item) => item.group === key);
          return (
            <div key={key} className="flex flex-col gap-1">
              <span className="mb-1 px-2 text-xs font-medium uppercase tracking-wider text-text-secondary opacity-60">
                {label}
              </span>
              <ul className="flex flex-col gap-0.5">
                {items.map((item) => {
                  const active = isActive(item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        className={[
                          'block rounded-md px-2 py-1.5 transition-colors',
                          active
                            ? 'border-l-2 border-accent bg-background pl-[calc(0.5rem-2px)] text-text-primary'
                            : 'text-text-secondary hover:text-text-primary',
                        ].join(' ')}
                      >
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
    </nav>
  );
}
