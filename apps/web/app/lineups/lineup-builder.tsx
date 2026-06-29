'use client';

import { useEffect, useMemo, useState, useTransition } from 'react';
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
  InfoTooltip,
} from '@/components/ui';

interface TeamOption {
  tid: number;
  abbrev: string;
  name: string;
  region: string;
}

interface Props {
  options: PlayerOption[];
  saved: SavedLineupRow[];
  snapshotId: number;
  teams: TeamOption[];
  userTid: number | null;
}

const SLOTS = ['PG', 'SG', 'SF', 'PF', 'C'] as const;
type Slot = (typeof SLOTS)[number];

type SlotMap = Record<Slot, number | null>;

const emptySlots = (): SlotMap => ({
  PG: null,
  SG: null,
  SF: null,
  PF: null,
  C: null,
});

const SLOT_FITS: Record<Slot, string[]> = {
  PG: ['PG', 'G'],
  SG: ['SG', 'G', 'PG'],
  SF: ['SF', 'GF', 'F', 'SG'],
  PF: ['PF', 'F', 'FC', 'SF'],
  C: ['C', 'FC', 'PF'],
};

function fmt(n: number | null | undefined, decimals = 1): string {
  if (n == null) return '—';
  return n.toFixed(decimals);
}

async function fetchSynergy(
  playerIds: number[],
  playoffs: boolean,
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

function autoBuild(roster: PlayerOption[]): SlotMap {
  const sorted = [...roster].sort(
    (a, b) => (b.trueValue ?? -Infinity) - (a.trueValue ?? -Infinity),
  );
  const used = new Set<number>();
  const slots = emptySlots();

  for (const slot of SLOTS) {
    const fits = SLOT_FITS[slot];
    let pick = sorted.find((p) => !used.has(p.id) && fits.includes(p.pos));
    if (!pick) pick = sorted.find((p) => !used.has(p.id));
    if (pick) {
      slots[slot] = pick.id;
      used.add(pick.id);
    }
  }
  return slots;
}

export function LineupBuilder({
  options,
  saved: initialSaved,
  snapshotId,
  teams,
  userTid,
}: Props) {
  const defaultTid = userTid ?? teams[0]?.tid ?? null;
  const [selectedTid, setSelectedTid] = useState<number | null>(defaultTid);
  const [slots, setSlots] = useState<SlotMap>(emptySlots());
  const [playoffs, setPlayoffs] = useState(false);
  const [synergy, setSynergy] = useState<SynergyResult | null>(null);
  const [synergyLoading, setSynergyLoading] = useState(false);
  const [synergyError, setSynergyError] = useState<string | null>(null);
  const [lineupName, setLineupName] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const savedLineups: SavedLineupRow[] = initialSaved;
  const [, startTransition] = useTransition();

  const teamAbbrByTid = useMemo(
    () => new Map(teams.map((t) => [t.tid, t.abbrev])),
    [teams],
  );
  const roster = useMemo(() => {
    if (selectedTid == null) return [];
    const abbr = teamAbbrByTid.get(selectedTid);
    if (!abbr) return [];
    return options.filter((p) => p.teamAbbr === abbr);
  }, [options, selectedTid, teamAbbrByTid]);

  const playerById = useMemo(
    () => new Map(options.map((p) => [p.id, p])),
    [options],
  );

  const playerIds = SLOTS.map((s) => slots[s]).filter(
    (id): id is number => id != null,
  );
  const allFilled = playerIds.length === 5;

  useEffect(() => {
    let cancelled = false;
    if (!allFilled) {
      setSynergy(null);
      return;
    }
    setSynergyLoading(true);
    setSynergyError(null);
    fetchSynergy(playerIds, playoffs).then((result) => {
      if (cancelled) return;
      setSynergyLoading(false);
      if (result) {
        setSynergy(result);
      } else {
        setSynergyError('Sidecar unavailable — start it to see synergy.');
        setSynergy(null);
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slots.PG, slots.SG, slots.SF, slots.PF, slots.C, playoffs]);

  function handleTeamChange(tidStr: string) {
    const tid = tidStr === '' ? null : Number(tidStr);
    setSelectedTid(tid);
    setSlots(emptySlots());
    setSynergy(null);
    setSynergyError(null);
    setLineupName('');
  }

  function handleSlotChange(slot: Slot, value: string) {
    const id = value === '' ? null : Number(value);
    setSlots((prev) => ({ ...prev, [slot]: id }));
  }

  function handleAutoBuild() {
    if (roster.length < 5) {
      showToast('Not enough rostered players to build a 5-man lineup.');
      return;
    }
    setSlots(autoBuild(roster));
  }

  function handleClear() {
    setSlots(emptySlots());
  }

  async function handleSave() {
    if (!allFilled) return;
    if (!lineupName.trim()) {
      showToast('Enter a lineup name before saving.');
      return;
    }
    const body = {
      snapshotId,
      teamTid: selectedTid,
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
      const json = (await res.json()) as {
        ok: boolean;
        id?: number;
        error?: string;
      };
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
      estimated_net_rating_impact:
        (row.synergyOff ?? 0) + (row.synergyDef ?? 0),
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

  const selectedTeam = teams.find((t) => t.tid === selectedTid);

  return (
    <div className="space-y-8">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 rounded-md border border-border-bright bg-surface-3 px-4 py-2.5 text-sm text-text-primary shadow-lg">
          {toast}
        </div>
      )}

      <Card>
        <CardBody className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-2">
            <label className="text-xs text-text-secondary">Team</label>
            <select
              value={selectedTid ?? ''}
              onChange={(e) => handleTeamChange(e.target.value)}
              className="rounded-md border border-border bg-bg-deep px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
            >
              {teams.length === 0 && <option value="">No teams</option>}
              {teams.map((t) => (
                <option key={t.tid} value={t.tid}>
                  {t.region} {t.name} ({t.abbrev})
                  {t.tid === userTid ? '  · my team' : ''}
                </option>
              ))}
            </select>
            <span className="text-xs text-text-tertiary">
              {selectedTeam
                ? `${roster.length} rostered players`
                : 'No team selected'}
            </span>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <Button
              variant="secondary"
              size="sm"
              onClick={handleClear}
              disabled={playerIds.length === 0}
            >
              Clear
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleAutoBuild}
              disabled={roster.length < 5}
            >
              Generate best lineup
            </Button>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>5-man lineup</CardTitle>
          <label className="flex cursor-pointer items-center gap-2 text-xs text-text-secondary">
            <input
              type="checkbox"
              checked={playoffs}
              onChange={(e) => setPlayoffs(e.target.checked)}
              className="accent-accent"
            />
            Playoffs intensity
            <InfoTooltip>
              In the BBGM sim, synergy effects are 2.5&times; stronger in the
              playoffs (factor 0.25 vs 0.1 in regular season). Toggle to see
              the playoff impact.
            </InfoTooltip>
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
                </div>
                <select
                  value={slots[slot] ?? ''}
                  onChange={(e) => handleSlotChange(slot, e.target.value)}
                  className="rounded-md border border-border bg-bg-deep px-2 py-2 text-xs text-text-primary focus:border-accent focus:outline-none"
                >
                  <option value="">— pick player —</option>
                  {roster.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.pos})
                      {p.trueValue != null
                        ? ` · TV ${p.trueValue.toFixed(1)}`
                        : ''}
                    </option>
                  ))}
                </select>
                {slots[slot] != null && (
                  <span className="text-xs text-text-tertiary">
                    {playerById.get(slots[slot]!)?.archetype ?? ''}
                  </span>
                )}
              </div>
            ))}
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <CardTitle>Synergy</CardTitle>
            <InfoTooltip>
              Direct port of BBGM&apos;s in-game synergy formula. Higher offense
              means the 5 players combine well (spacing, ball-handling, passing).
              Higher defense means complementary defenders.
            </InfoTooltip>
          </div>
        </CardHeader>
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
            <p className="animate-pulse text-sm text-text-secondary">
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
                hint="Estimated net rating swing from synergy alone, scaled by BBGM's reg-season (0.1×) or playoff (0.25×) factor. Positive = lineup outscores opponents."
              />
            </div>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Save</CardTitle>
        </CardHeader>
        <CardBody>
          <div className="flex gap-3">
            <input
              type="text"
              placeholder="Lineup name…"
              value={lineupName}
              onChange={(e) => setLineupName(e.target.value)}
              className="flex-1 rounded-md border border-border bg-bg-deep px-3 py-2 text-sm text-text-primary placeholder:text-text-tertiary focus:border-accent focus:outline-none"
            />
            <Button variant="primary" onClick={handleSave} disabled={!allFilled}>
              Save
            </Button>
          </div>
          {!allFilled && (
            <p className="mt-2 text-xs text-text-tertiary">
              Fill all 5 slots to enable saving.
            </p>
          )}
        </CardBody>
      </Card>

      {savedLineups.length > 0 && (
        <section>
          <SectionHeading title="Saved lineups" className="mb-4" />
          <div className="space-y-3">
            {savedLineups.map((row) => (
              <Card key={row.id}>
                <CardBody className="flex items-center justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <p className="truncate text-sm font-semibold text-text-primary">
                      {row.name}
                    </p>
                    <p className="truncate text-xs text-text-tertiary">
                      {row.players
                        .map((p) => `${p.slot}: ${p.name}`)
                        .join(' · ')}
                    </p>
                    {(row.synergyOff != null || row.synergyDef != null) && (
                      <div className="flex gap-5 text-xs">
                        <span className="text-text-secondary">
                          Off <Delta value={row.synergyOff} />
                        </span>
                        <span className="text-text-secondary">
                          Def <Delta value={row.synergyDef} />
                        </span>
                        <span className="text-text-secondary">
                          Reb <Delta value={row.synergyReb} />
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
