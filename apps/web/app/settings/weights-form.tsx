'use client';

import { useState } from 'react';
import type { WeightConfig } from '@/lib/db/queries/settings-shared';
import { DEFAULT_WEIGHTS } from '@/lib/db/queries/settings-shared';
import {
  Card,
  CardHeader,
  CardTitle,
  CardBody,
  Button,
} from '@/components/ui';

const FIELD_META: Record<
  keyof WeightConfig,
  { label: string; min: number; max: number; step: number; hint: string }
> = {
  shots_per_100: {
    label: 'Shots per 100 possessions (off)',
    min: 20,
    max: 80,
    step: 0.5,
    hint: 'Expected offensive shots per 100',
  },
  assist_weight: {
    label: 'Assist weight',
    min: 0.5,
    max: 3,
    step: 0.05,
    hint: 'Multiplier on assist value',
  },
  ft_weight: {
    label: 'Free throw weight',
    min: 0.5,
    max: 2,
    step: 0.05,
    hint: 'Multiplier on free throw contribution',
  },
  to_weight: {
    label: 'Turnover penalty weight',
    min: 0.5,
    max: 2,
    step: 0.05,
    hint: 'Multiplier on turnover cost',
  },
  opp_shots_per_100: {
    label: 'Opp shots per 100 possessions (def)',
    min: 20,
    max: 80,
    step: 0.5,
    hint: 'Expected defensive shots per 100',
  },
  opp_avg_pts_per_shot: {
    label: 'Opp avg pts per shot',
    min: 0.5,
    max: 2,
    step: 0.01,
    hint: 'Points opponent scores per shot attempt',
  },
  pts_per_steal: {
    label: 'Pts per steal',
    min: 0.5,
    max: 3,
    step: 0.05,
    hint: 'Value of each steal in points',
  },
  pts_per_block: {
    label: 'Pts per block',
    min: 0.5,
    max: 3,
    step: 0.05,
    hint: 'Value of each block in points',
  },
  pts_per_drb: {
    label: 'Pts per defensive rebound',
    min: 0.3,
    max: 2,
    step: 0.05,
    hint: 'Value of each defensive rebound',
  },
  pts_per_orb: {
    label: 'Pts per offensive rebound',
    min: 0.5,
    max: 3,
    step: 0.05,
    hint: 'Value of each offensive rebound',
  },
  foul_penalty_weight: {
    label: 'Foul penalty weight',
    min: 0.1,
    max: 2,
    step: 0.05,
    hint: 'Multiplier on foul-drawn penalty',
  },
  durability_floor: {
    label: 'Durability floor',
    min: 0.1,
    max: 1,
    step: 0.05,
    hint: 'Minimum durability multiplier (0–1)',
  },
};

type Status =
  | { type: 'idle' }
  | { type: 'saving' }
  | { type: 'recomputing' }
  | { type: 'done'; count: number }
  | { type: 'error'; message: string };

export function WeightsForm({ initialWeights }: { initialWeights: WeightConfig }) {
  const [weights, setWeights] = useState<WeightConfig>({ ...initialWeights });
  const [status, setStatus] = useState<Status>({ type: 'idle' });

  function handleChange(field: keyof WeightConfig, value: string) {
    const parsed = parseFloat(value);
    if (!isNaN(parsed)) {
      setWeights((prev) => ({ ...prev, [field]: parsed }));
    }
  }

  async function handleSave() {
    setStatus({ type: 'saving' });
    try {
      setStatus({ type: 'recomputing' });
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(weights),
      });
      const json = (await res.json()) as {
        ok: boolean;
        count?: number;
        derivedError?: string;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setStatus({
          type: 'error',
          message: json.error ?? json.derivedError ?? 'Unknown error',
        });
        return;
      }
      setStatus({ type: 'done', count: json.count ?? 0 });
    } catch (e) {
      setStatus({ type: 'error', message: (e as Error).message });
    }
  }

  async function handleReset() {
    if (!confirm('Reset all weights to defaults? This will trigger a recompute.')) return;
    setWeights({ ...DEFAULT_WEIGHTS });
    setStatus({ type: 'saving' });
    try {
      setStatus({ type: 'recomputing' });
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(DEFAULT_WEIGHTS),
      });
      const json = (await res.json()) as {
        ok: boolean;
        count?: number;
        derivedError?: string;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setStatus({
          type: 'error',
          message: json.error ?? json.derivedError ?? 'Unknown error',
        });
        return;
      }
      setStatus({ type: 'done', count: json.count ?? 0 });
    } catch (e) {
      setStatus({ type: 'error', message: (e as Error).message });
    }
  }

  const isBusy = status.type === 'saving' || status.type === 'recomputing';

  return (
    <div className="space-y-10">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {(Object.keys(FIELD_META) as (keyof WeightConfig)[]).map((field) => {
          const meta = FIELD_META[field];
          return (
            <Card key={field}>
              <CardHeader>
                <CardTitle className="normal-case tracking-normal text-[12px]">
                  {meta.label}
                </CardTitle>
              </CardHeader>
              <CardBody className="space-y-3">
                <input
                  id={field}
                  type="number"
                  min={meta.min}
                  max={meta.max}
                  step={meta.step}
                  value={weights[field]}
                  onChange={(e) => handleChange(field, e.target.value)}
                  disabled={isBusy}
                  className="w-full border border-border bg-bg-deep px-3 py-2.5 font-mono text-sm text-text-primary focus:border-cyan focus:outline-none transition-colors disabled:opacity-50"
                />
                <p className="font-mono text-[11px] text-text-tertiary">{meta.hint}</p>
              </CardBody>
            </Card>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-4 border-t border-border/60 pt-6">
        <Button variant="primary" size="md" onClick={handleSave} disabled={isBusy}>
          {isBusy ? 'Saving & recomputing…' : 'Save & recompute'}
        </Button>
        <Button variant="secondary" size="md" onClick={handleReset} disabled={isBusy}>
          Reset to defaults
        </Button>

        {(status.type === 'saving' || status.type === 'recomputing') && (
          <span className="font-display text-[11px] font-semibold uppercase tracking-[0.18em] text-text-secondary animate-pulse">
            Saved · recomputing…
          </span>
        )}
        {status.type === 'done' && (
          <span className="font-display text-[11px] font-semibold uppercase tracking-[0.18em] text-positive">
            Done · {status.count} players updated
          </span>
        )}
        {status.type === 'error' && (
          <span className="font-display text-[11px] font-semibold uppercase tracking-[0.18em] text-negative">
            Error: {status.message}
          </span>
        )}
      </div>
    </div>
  );
}
