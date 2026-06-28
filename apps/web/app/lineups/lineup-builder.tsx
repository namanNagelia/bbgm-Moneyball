'use client';

import { useState, useTransition } from 'react';
import type { PlayerOption, SavedLineupRow } from '@/lib/db/queries/lineups';
import type { SynergyResult } from '@/lib/sidecar';
import {
  SectionHeading,
  Card,
  CardHeader,
  CardTitle,
  CardBody,
  StatBlock,
  Pill,
  Delta,
  Button,
} from '@/components/ui';

interface Props {
  options: PlayerOption[];
  saved: SavedLineupRow[];
  snapshotId: number;
}

const SLOTS = ['PG', 'SG', 'SF', 'PF', 'C'] as const;
type Slot = typeof SLOTS[number];

type SlotMap = Record<Slot, number | null>;

const emptySlots = (): SlotMap => ({ PG: null, SG: null, SF: null, PF: null, C: null });

function fmt(n: number | null | undefined, decimals = 1): string {
  if (n == null) return '—';
  return n.toFixed(decimals);
}

async function fetchSynergy(
  playerIds: number[],
  playoffs: boolean
): Promise<SynergyResult | null> {
  try {
    const res = await fetch('/api/synergy-score', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ player_ids: playerIds, playoffs }),
    });
    if (!res.ok) return null;
    return res.json() as Promise<SynergyResult>;
  } catch {
    return null;
  }
}

export function LineupBuilder({ options, saved: initialSaved, snapshotId }: Props) {
  const [slots, setSlots] = useState<SlotMap>(emptySlots());
  const [playoffs, setPlayoffs] = useState(false);
  const [synergy, setSynergy] = useState<SynergyResult | null>(null);
  const [synergyLoading, setSynergyLoading] = useState(false);
  const [synergyError, setSynergyError] = useState<string | null>(null);
  const [lineupName, setLineupName] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [savedLineups, setSavedLineups] = useState<SavedLineupRow[]>(initialSaved);
  const [, startTransition] = useTransition();

  const playerIds = SLOTS.map((s) => slots[s]).filter((id): id is number => id != null);
  const allFilled = playerIds.length === 5;

  const playerById = new Map(options.map((p) => [p.id, p]));

  async function handleSlotChange(slot: Slot, value: string) {
    const id = value === '' ? null : Number(value);
    const next = { ...slots, [slot]: id };
    setSlots(next);

    const ids = SLOTS.map((s) => next[s]).filter((v): v is number => v != null);
    if (ids.length === 5) {
      setSynergyLoading(true);
      setSynergyError(null);
      const result = await fetchSynergy(ids, playoffs);
      setSynergyLoading(false);
      if (result) {
        setSynergy(result);
      } else {
        setSynergyError('Sidecar unavailable — start it to see synergy scores.');
        setSynergy(null);
      }
    } else {
      setSynergy(null);
    }
  }

  async function handlePlayoffsToggle(checked: boolean) {
    setPlayoffs(checked);
    if (allFilled) {
      setSynergyLoading(true);
      setSynergyError(null);
      const result = await fetchSynergy(playerIds, checked);
      setSynergyLoading(false);
      if (result) {
        setSynergy(result);
      } else {
        setSynergyError('Sidecar unavailable.');
        setSynergy(null);
      }
    }
  }

  async function handleSave() {
    if (!allFilled) return;
    if (!lineupName.trim()) {
      showToast('Enter a lineup name before saving.');
      return;
    }
    const body = {
      snapshotId,
      teamTid: null,
      name: lineupName.trim(),
      pgPid: slots.PG!,
      sgPid: slots.SG!,
      sfPid: slots.SF!,
      pfPid: slots.PF!,
      cPid: slots.C!,
      notes: '',
      synergyOff: synergy?.off ?? 0,
      synergyDef: synergy?.def ?? 0,
      synergyReb: synergy?.reb ?? 0,
    };
    try {
      const res = await fetch('/api/lineups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = (await res.json()) as { ok: boolean; id?: number; error?: string };
      if (json.ok) {
        showToast('Lineup saved!');
        setLineupName('');
        startTransition(() => {
          window.location.reload();
        });
      } else {
        showToast(`Save failed: ${json.error ?? 'unknown error'}`);
      }
    } catch (err) {
      showToast(`Save failed: ${(err as Error).message}`);
    }
  }

  function handleLoad(row: SavedLineupRow) {
    const next: SlotMap = {
      PG: row.players[0]?.id ?? null,
      SG: row.players[1]?.id ?? null,
      SF: row.players[2]?.id ?? null,
      PF: row.players[3]?.id ?? null,
      C: row.players[4]?.id ?? null,
    };
    setSlots(next);
    setSynergy({
      off: row.synergyOff ?? 0,
      def: row.synergyDef ?? 0,
      reb: row.synergyReb ?? 0,
      estimated_net_rating_impact: (row.synergyOff ?? 0) + (row.synergyDef ?? 0),
    });
    setSynergyError(null);
    setLineupName(row.name);
  }

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }

  const netRating = synergy?.estimated_net_rating_impact ?? null;
  const netTone =
    netRating == null ? 'default' : netRating >= 0 ? 'positive' : 'negative';

  return (
    <div className="space-y-8">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 border border-border bg-surface px-4 py-2.5 font-display text-[11px] font-semibold uppercase tracking-[0.18em] text-text-primary shadow-lg glow-cyan-subtle">
          {toast}
        </div>
      )}

      <section>
        <SectionHeading overline="Roster" title="Player Slots" className="mb-5" />
        <Card glow>
          <CardHeader>
            <CardTitle>5-Man Lineup</CardTitle>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={playoffs}
                onChange={(e) => handlePlayoffsToggle(e.target.checked)}
                className="accent-[var(--color-cyan)]"
              />
              <span className="font-display text-[11px] font-semibold uppercase tracking-[0.18em] text-text-secondary">
                Playoffs intensity
              </span>
            </label>
          </CardHeader>
          <CardBody>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-5">
              {SLOTS.map((slot) => (
                <div key={slot} className="flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <Pill
                      variant={
                        slot === 'PG' || slot === 'SG'
                          ? 'cyan'
                          : slot === 'SF'
                          ? 'amber'
                          : 'positive'
                      }
                      size="xs"
                    >
                      {slot}
                    </Pill>
                    <span className="font-display text-[10px] font-semibold uppercase tracking-[0.18em] text-text-secondary">
                      Position
                    </span>
                  </div>
                  <select
                    value={slots[slot] ?? ''}
                    onChange={(e) => handleSlotChange(slot, e.target.value)}
                    className="border border-border bg-bg-deep px-2 py-2 font-mono text-[12px] text-text-primary focus:border-cyan focus:outline-none transition-colors"
                  >
                    <option value="">— pick player —</option>
                    {options.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.pos}){p.teamAbbr ? ` · ${p.teamAbbr}` : ''}
                        {p.trueValue != null ? ` · TV ${p.trueValue.toFixed(1)}` : ''}
                      </option>
                    ))}
                  </select>
                  {slots[slot] != null && (
                    <span className="font-display text-[10px] font-semibold uppercase tracking-[0.14em] text-text-tertiary">
                      {playerById.get(slots[slot]!)?.archetype ?? ''}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </CardBody>
        </Card>
      </section>

      <section>
        <SectionHeading overline="Analysis" title="Synergy Score" className="mb-5" />
        <Card>
          <CardBody>
            {synergyError && (
              <p className="mb-4 font-mono text-xs text-negative">{synergyError}</p>
            )}
            {!allFilled && !synergyError && (
              <p className="text-sm text-text-secondary">
                Fill all 5 slots to compute synergy.
              </p>
            )}
            {synergyLoading && (
              <p className="font-display text-[11px] font-semibold uppercase tracking-[0.18em] text-text-secondary animate-pulse">
                Scoring…
              </p>
            )}
            {synergy && !synergyLoading && (
              <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
                <StatBlock
                  label="Offense"
                  value={fmt(synergy.off)}
                  tone={synergy.off >= 0 ? 'positive' : 'negative'}
                  size="md"
                />
                <StatBlock
                  label="Defense"
                  value={fmt(synergy.def)}
                  tone={synergy.def >= 0 ? 'positive' : 'negative'}
                  size="md"
                />
                <StatBlock
                  label="Rebounding"
                  value={fmt(synergy.reb)}
                  tone={synergy.reb >= 0 ? 'positive' : 'negative'}
                  size="md"
                />
                <StatBlock
                  label="Est. Net Rating"
                  value={<Delta value={netRating} digits={2} />}
                  tone={netTone}
                  size="md"
                />
              </div>
            )}
          </CardBody>
        </Card>
      </section>

      <section>
        <SectionHeading overline="Storage" title="Save Lineup" className="mb-5" />
        <Card>
          <CardBody>
            <div className="flex gap-3">
              <input
                type="text"
                placeholder="Lineup name…"
                value={lineupName}
                onChange={(e) => setLineupName(e.target.value)}
                className="flex-1 border border-border bg-bg-deep px-3 py-2.5 font-mono text-sm text-text-primary placeholder:text-text-tertiary focus:border-cyan focus:outline-none transition-colors"
              />
              <Button
                variant="primary"
                onClick={handleSave}
                disabled={!allFilled}
              >
                Save
              </Button>
            </div>
            {!allFilled && (
              <p className="mt-2 font-mono text-xs text-text-tertiary">
                Fill all 5 slots to enable saving.
              </p>
            )}
          </CardBody>
        </Card>
      </section>

      {savedLineups.length > 0 && (
        <section>
          <SectionHeading overline="History" title="Saved Lineups" className="mb-5" />
          <div className="space-y-3">
            {savedLineups.map((row) => (
              <Card key={row.id}>
                <CardBody className="flex items-center justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <p className="font-display text-[13px] font-semibold uppercase tracking-[0.14em] text-text-primary truncate">
                      {row.name}
                    </p>
                    <p className="font-mono text-[11px] text-text-tertiary truncate">
                      {row.players.map((p) => `${p.slot}: ${p.name}`).join(' · ')}
                    </p>
                    {(row.synergyOff != null || row.synergyDef != null) && (
                      <div className="flex gap-5">
                        <span className="font-mono text-[11px] text-text-secondary">
                          Off{' '}
                          <Delta value={row.synergyOff} />
                        </span>
                        <span className="font-mono text-[11px] text-text-secondary">
                          Def{' '}
                          <Delta value={row.synergyDef} />
                        </span>
                        <span className="font-mono text-[11px] text-text-secondary">
                          Reb{' '}
                          <Delta value={row.synergyReb} />
                        </span>
                      </div>
                    )}
                  </div>
                  <Button variant="secondary" size="sm" onClick={() => handleLoad(row)}>
                    Load
                  </Button>
                </CardBody>
              </Card>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
