'use client';

import { useEffect, useState } from 'react';

interface Props {
  snapshotId: number;
  playerId: number;
  onChange?: (drafted: boolean) => void;
}

const storageKey = (snapshotId: number, playerId: number) =>
  `bbgm-mb:drafted:s${snapshotId}:p${playerId}`;

export function isDraftedLocal(snapshotId: number, playerId: number): boolean {
  if (typeof window === 'undefined') return false;
  return window.localStorage.getItem(storageKey(snapshotId, playerId)) === '1';
}

export function setDraftedLocal(
  snapshotId: number,
  playerId: number,
  drafted: boolean,
): void {
  if (typeof window === 'undefined') return;
  const key = storageKey(snapshotId, playerId);
  if (drafted) window.localStorage.setItem(key, '1');
  else window.localStorage.removeItem(key);
}

export function DraftedToggle({ snapshotId, playerId, onChange }: Props) {
  const [drafted, setDrafted] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const initial = isDraftedLocal(snapshotId, playerId);
    setDrafted(initial);
    setHydrated(true);
    onChange?.(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snapshotId, playerId]);

  function toggle() {
    const next = !drafted;
    setDrafted(next);
    setDraftedLocal(snapshotId, playerId, next);
    onChange?.(next);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={drafted}
      className={[
        'inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium transition-colors',
        !hydrated
          ? 'border-border bg-surface-2 text-text-tertiary'
          : drafted
            ? 'border-positive/40 bg-positive/10 text-positive hover:bg-positive/20'
            : 'border-border bg-surface-2 text-text-secondary hover:border-border-bright hover:text-text-primary',
      ].join(' ')}
    >
      <span
        aria-hidden="true"
        className={[
          'inline-block h-3 w-3 rounded-sm border',
          drafted ? 'border-positive bg-positive' : 'border-border-bright bg-transparent',
        ].join(' ')}
      />
      {drafted ? 'Drafted' : 'Mark drafted'}
    </button>
  );
}
