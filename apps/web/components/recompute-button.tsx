'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';

interface Props {
  className?: string;
  label?: string;
}

export function RecomputeButton({
  className = '',
  label = 'Recompute analytics',
}: Props) {
  const router = useRouter();
  const [status, setStatus] = useState<'idle' | 'running' | 'done' | 'error'>(
    'idle',
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  async function run() {
    setStatus('running');
    setErrorMsg(null);
    try {
      const res = await fetch('/api/recompute', { method: 'POST' });
      const data = (await res.json()) as { ok: boolean; error?: string };
      if (!data.ok) {
        setStatus('error');
        setErrorMsg(data.error ?? 'Unknown error');
        return;
      }
      setStatus('done');
      startTransition(() => {
        router.refresh();
        setTimeout(() => setStatus('idle'), 2000);
      });
    } catch (err) {
      setStatus('error');
      setErrorMsg((err as Error).message);
    }
  }

  return (
    <span className={['inline-flex flex-col items-end gap-1', className].join(' ')}>
      <button
        type="button"
        onClick={run}
        disabled={status === 'running'}
        className={[
          'inline-flex items-center rounded-md border px-3 py-1.5 text-xs font-medium transition-colors',
          status === 'running'
            ? 'border-border bg-surface-2 text-text-tertiary'
            : status === 'done'
              ? 'border-positive/40 bg-positive/10 text-positive'
              : status === 'error'
                ? 'border-negative/40 bg-negative/10 text-negative hover:bg-negative/20'
                : 'border-border bg-surface-2 text-text-secondary hover:border-border-bright hover:text-text-primary',
        ].join(' ')}
      >
        {status === 'running' && (
          <svg
            className="mr-2 h-3 w-3 animate-spin"
            viewBox="0 0 24 24"
            fill="none"
          >
            <circle
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="3"
              className="opacity-25"
            />
            <path
              fill="currentColor"
              d="M4 12a8 8 0 018-8v4l3-3-3-3v4a8 8 0 00-8 8h4z"
              className="opacity-75"
            />
          </svg>
        )}
        {status === 'running' && 'Recomputing…'}
        {status === 'done' && '✓ Done'}
        {(status === 'idle' || status === 'error') && label}
      </button>
      {errorMsg && (
        <span className="max-w-xs text-right text-[11px] text-negative">
          {errorMsg}
        </span>
      )}
    </span>
  );
}
