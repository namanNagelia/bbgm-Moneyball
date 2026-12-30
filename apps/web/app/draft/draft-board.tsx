'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { DraftProspect } from '@/lib/db/queries/draft';
import { BarRatings } from '@/components/charts/bar-ratings';
import type { BarRatingItem } from '@/components/charts/bar-ratings';
import {
  Card,
  CardHeader,
  CardTitle,
  CardBody,
  Pill,
  PositionPill,
  DataTable,
  THead,
  TBody,
  TR,
  TH,
  TD,
  Delta,
  SectionHeading,
  InfoTooltip,
} from '@/components/ui';
import {
  DraftedToggle,
  isDraftedLocal,
  setDraftedLocal,
} from './drafted-toggle';

const RATING_LABELS: Record<string, string> = {
  hgt: 'Height',
  stre: 'Strength',
  spd: 'Speed',
  jmp: 'Jump',
  endu: 'Endurance',
  ins: 'Inside Scoring',
  dnk: 'Dunk',
  ft: 'Free Throw',
  fg: 'Mid-Range',
  tp: '3-Point',
  oiq: 'Offensive IQ',
  diq: 'Defensive IQ',
  drb: 'Dribbling',
  pss: 'Passing',
  reb: 'Rebounding',
};

function ratingsToBarItems(r: Record<string, number>): BarRatingItem[] {
  return Object.entries(r).map(([k, v]) => ({
    label: RATING_LABELS[k] ?? k,
    value: v,
  }));
}

function isNormalized(r: Record<string, number>): boolean {
  const vals = Object.values(r);
  return vals.length > 0 && vals.every((v) => v >= 0 && v <= 1);
}

function projectedToBarItems(
  r: Record<string, number>,
  normalized: boolean,
): BarRatingItem[] {
  return Object.entries(r).map(([k, v]) => ({
    label: RATING_LABELS[k] ?? k,
    value: normalized ? Math.round(v * 100) : v,
  }));
}

interface Props {
  snapshotId: number;
  prospects: DraftProspect[];
}

type SortKey =
  | 'draftScore'
  | 'name'
  | 'pos'
  | 'age'
  | 'ovr'
  | 'pot'
  | 'currentTv'
  | 'projPeak'
  | 'peakAge'
  | 'upside';

type SortDir = 'asc' | 'desc';

function buildScoreOf(ratings: Record<string, number>): number {
  const hgt  = ratings.hgt  ?? 0;
  const stre = ratings.stre ?? 0;
  const spd  = ratings.spd  ?? 0;
  const jmp  = ratings.jmp  ?? 0;
  const oiq  = ratings.oiq  ?? 0;
  const diq  = ratings.diq  ?? 0;
  return (
    0.30 * hgt +
    0.20 * stre +
    0.15 * spd +
    0.10 * jmp +
    0.125 * oiq +
    0.125 * diq
  );
}

function draftScoreOf(p: DraftProspect): number | null {
  const peak = p.projectedPeakTrueValue ?? p.currentTrueValue;
  const current = p.currentTrueValue ?? p.projectedPeakTrueValue;
  if (peak == null || current == null) return null;

  const build = buildScoreOf(p.currentRatings);
  const buildBonus = 0.10 * Math.max(0, build - 55);

  const upside = peak - current;
  const upsideBonus =
    0.55 * Math.max(0, 22 - p.age) + 0.20 * Math.max(0, upside - 4);

  const hgt = p.currentRatings.hgt ?? 0;
  const heightBonus = 0.04 * Math.max(0, hgt - 45);

  const drb = p.currentRatings.drb ?? 0;
  const pss = p.currentRatings.pss ?? 0;
  const oiq = p.currentRatings.oiq ?? 0;
  const currentPassingComposite = (0.4 * drb + 1.0 * pss + 0.5 * oiq) / 1.9;
  const gravityBonus = 0.10 * Math.max(0, currentPassingComposite - 60);

  const readinessBonus = 0.10 * Math.max(0, current - 18);

  return (
    0.65 * peak +
    0.35 * current +
    buildBonus +
    upsideBonus +
    heightBonus +
    gravityBonus +
    readinessBonus
  );
}

function sortValue(p: DraftProspect, key: SortKey): number | string | null {
  switch (key) {
    case 'draftScore': return draftScoreOf(p);
    case 'name':       return p.name;
    case 'pos':        return p.pos;
    case 'age':        return p.age;
    case 'ovr':        return p.currentOvr;
    case 'pot':        return p.currentPot;
    case 'currentTv':  return p.currentTrueValue;
    case 'projPeak':   return p.projectedPeakTrueValue;
    case 'peakAge':    return p.projectedPeakAge;
    case 'upside':
      return p.projectedPeakTrueValue != null && p.currentTrueValue != null
        ? p.projectedPeakTrueValue - p.currentTrueValue
        : null;
  }
}

function compareBy(a: DraftProspect, b: DraftProspect, key: SortKey, dir: SortDir): number {
  const av = sortValue(a, key);
  const bv = sortValue(b, key);
  if (av == null && bv == null) return 0;
  if (av == null) return 1;
  if (bv == null) return -1;
  if (typeof av === 'string' && typeof bv === 'string') {
    const cmp = av.localeCompare(bv);
    return dir === 'asc' ? cmp : -cmp;
  }
  const cmp = (av as number) - (bv as number);
  return dir === 'asc' ? cmp : -cmp;
}

export function DraftBoard({ snapshotId, prospects }: Props) {
  const [draftedMap, setDraftedMap] = useState<Record<number, boolean>>({});
  const [hideDrafted, setHideDrafted] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>('draftScore');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  useEffect(() => {
    const initial: Record<number, boolean> = {};
    for (const p of prospects) {
      if (isDraftedLocal(snapshotId, p.id)) initial[p.id] = true;
    }
    setDraftedMap(initial);
  }, [snapshotId, prospects]);

  function handleSort(key: SortKey) {
    if (key === sortKey) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  }

  function handleToggle(playerId: number, drafted: boolean) {
    setDraftedMap((prev) => ({ ...prev, [playerId]: drafted }));
  }

  function handleReset() {
    if (
      !window.confirm(
        'Clear all "Drafted" marks for this draft class? This only affects your local view.',
      )
    ) {
      return;
    }
    for (const p of prospects) {
      setDraftedLocal(snapshotId, p.id, false);
    }
    setDraftedMap({});
  }

  const draftedCount = Object.values(draftedMap).filter(Boolean).length;
  const filtered = hideDrafted
    ? prospects.filter((p) => !draftedMap[p.id])
    : prospects;
  const visible = [...filtered].sort((a, b) => compareBy(a, b, sortKey, sortDir));

  function SortIndicator({ col }: { col: SortKey }) {
    if (col !== sortKey) return <span className="ml-1 text-text-tertiary">↕</span>;
    return <span className="ml-1 text-accent">{sortDir === 'asc' ? '↑' : '↓'}</span>;
  }

  function sortable(col: SortKey, label: React.ReactNode, align: 'left' | 'right' | 'center' = 'left') {
    return (
      <TH
        align={align}
        onClick={() => handleSort(col)}
        className="cursor-pointer select-none hover:text-accent"
      >
        {label}
        <SortIndicator col={col} />
      </TH>
    );
  }

  return (
    <section>
      <SectionHeading
        overline="Prospects"
        title="Big board"
        subtitle="Click a name to see ratings. Click a row to expand the rating comparison. Mark prospects as drafted as picks come in."
        className="mb-5"
        actions={
          <div className="flex items-center gap-3">
            <label className="flex cursor-pointer items-center gap-2 text-xs text-text-secondary">
              <input
                type="checkbox"
                checked={hideDrafted}
                onChange={(e) => setHideDrafted(e.target.checked)}
                className="accent-accent"
              />
              Hide drafted ({draftedCount})
            </label>
            {draftedCount > 0 && (
              <button
                type="button"
                onClick={handleReset}
                className="text-xs text-text-secondary hover:text-negative"
              >
                Reset
              </button>
            )}
          </div>
        }
      />

      <DataTable>
        <THead>
          <TR>
            <TH>#</TH>
            {sortable('name', 'Name')}
            {sortable('pos', 'Pos', 'center')}
            {sortable('age', 'Age', 'right')}
            {sortable(
              'ovr',
              <span className="inline-flex items-center gap-1">
                OVR
                <InfoTooltip>
                  BBGM&apos;s current overall rating (0–100). The label the
                  game displays. Not the primary draft signal here.
                </InfoTooltip>
              </span>,
              'right',
            )}
            {sortable(
              'pot',
              <span className="inline-flex items-center gap-1">
                POT
                <InfoTooltip>
                  BBGM&apos;s potential estimate (0–100). Rough formula:
                  <code> ~72 − 2.3·age + 0.83·ovr</code> plus noise. Peak OVR
                  the sim thinks they might reach — but this ignores what
                  actually drives sim production.
                </InfoTooltip>
              </span>,
              'right',
            )}
            {sortable(
              'currentTv',
              <span className="inline-flex items-center gap-1">
                True Value
                <InfoTooltip>
                  Sim-aware value TODAY. Points produced per 100 possessions
                  from the composite ratings the simulator actually consumes.
                </InfoTooltip>
              </span>,
              'right',
            )}
            {sortable(
              'projPeak',
              <span className="inline-flex items-center gap-1">
                Proj Peak
                <InfoTooltip>
                  Peak True Value across age 19–38, projecting ratings forward
                  with BBGM&apos;s actual dev curves. This is the default sort
                  because it&apos;s the best sim-based prediction of what this
                  prospect will be worth at their best.
                </InfoTooltip>
              </span>,
              'right',
            )}
            {sortable('peakAge', 'Peak Age', 'right')}
            {sortable(
              'upside',
              <span className="inline-flex items-center gap-1">
                Upside
                <InfoTooltip>
                  Proj Peak &minus; Current True Value. How much better than
                  today they can get.
                </InfoTooltip>
              </span>,
              'right',
            )}
            {sortable(
              'draftScore',
              <span className="inline-flex items-center gap-1">
                Score
                <InfoTooltip>
                  <strong>Base:</strong> 0.65 &times; Proj Peak + 0.35 &times;
                  Current TV.<br />
                  <strong>+ Build:</strong> 0.10 &times; max(0, build &minus;
                  55). Build = 0.30&middot;hgt + 0.20&middot;stre +
                  0.15&middot;spd + 0.10&middot;jmp + 0.125&middot;(oiq+diq).<br />
                  <strong>+ Upside variance:</strong> 0.55 &times; max(0, 22
                  &minus; age) + 0.20 &times; max(0, upside &minus; 4). Raw
                  young players get boom potential.<br />
                  <strong>+ Height lock:</strong> 0.04 &times; max(0, hgt
                  &minus; 45). Height is permanent.<br />
                  <strong>+ Skill gravity:</strong> 0.10 &times; max(0,
                  currentPassingComposite &minus; 60). Composite =
                  0.4&middot;drb + 1.0&middot;pss + 0.5&middot;oiq at CURRENT
                  ratings. Raw prospects with elite handles but weak IQ
                  don&apos;t get credit for orchestration they haven&apos;t
                  proven.<br />
                  <strong>+ Readiness:</strong> 0.10 &times; max(0, current
                  TV &minus; 18). Rewards prospects already producing at a
                  rotation level. BBGM POT excluded.
                </InfoTooltip>
              </span>,
              'right',
            )}
            <TH align="center">Status</TH>
          </TR>
        </THead>
        {visible.map((p, i) => (
          <ProspectRows
            key={p.id}
            prospect={p}
            rank={i + 1}
            snapshotId={snapshotId}
            drafted={!!draftedMap[p.id]}
            onToggle={(d) => handleToggle(p.id, d)}
          />
        ))}
      </DataTable>
    </section>
  );
}

function ProspectRows({
  prospect,
  rank,
  snapshotId,
  drafted,
  onToggle,
}: {
  prospect: DraftProspect;
  rank: number;
  snapshotId: number;
  drafted: boolean;
  onToggle: (drafted: boolean) => void;
}) {
  const upside =
    prospect.projectedPeakTrueValue != null &&
    prospect.currentTrueValue != null
      ? prospect.projectedPeakTrueValue - prospect.currentTrueValue
      : null;

  const currentItems = ratingsToBarItems(prospect.currentRatings);
  const normalized =
    prospect.projectedRatings != null
      ? isNormalized(prospect.projectedRatings)
      : false;
  const projItems =
    prospect.projectedRatings != null
      ? projectedToBarItems(prospect.projectedRatings, normalized)
      : null;

  return (
    <TBody>
      <TR className={drafted ? 'opacity-50' : ''}>
        <TD mono className="w-10 text-text-tertiary">
          {rank}
        </TD>
        <TD>
          <Link
            href={`/players/${prospect.bbgmPid}`}
            className={[
              'font-medium hover:text-accent',
              drafted ? 'line-through text-text-secondary' : 'text-text-primary',
            ].join(' ')}
          >
            {prospect.name}
          </Link>
        </TD>
        <TD align="center">
          <PositionPill pos={prospect.pos} />
        </TD>
        <TD align="right" mono className="text-text-secondary">
          {prospect.age}
        </TD>
        <TD align="right" mono className="text-text-secondary">
          {prospect.currentOvr}
        </TD>
        <TD align="right" mono className="text-text-secondary">
          {prospect.currentPot}
        </TD>
        <TD align="right" mono className="text-text-secondary">
          {prospect.currentTrueValue != null
            ? prospect.currentTrueValue.toFixed(1)
            : '—'}
        </TD>
        <TD align="right" mono className="text-accent">
          {prospect.projectedPeakTrueValue != null
            ? prospect.projectedPeakTrueValue.toFixed(1)
            : '—'}
        </TD>
        <TD align="right" mono className="text-text-secondary">
          {prospect.projectedPeakAge ?? '—'}
        </TD>
        <TD align="right">
          <Delta value={upside} />
        </TD>
        <TD align="right" mono className="font-semibold text-accent">
          {(() => {
            const s = draftScoreOf(prospect);
            return s != null ? s.toFixed(1) : '—';
          })()}
        </TD>
        <TD align="center">
          <DraftedToggle
            snapshotId={snapshotId}
            playerId={prospect.id}
            onChange={onToggle}
          />
        </TD>
      </TR>

      <TR className={drafted ? 'opacity-50' : ''}>
        <TD colSpan={12} className="p-0">
          <details className="group">
            <summary className="flex cursor-pointer list-none select-none items-center gap-2 px-3 py-2 transition-colors hover:bg-surface-2/40">
              <span className="text-xs text-text-tertiary transition-transform duration-150 group-open:rotate-90">
                ▶
              </span>
              <span className="text-xs text-text-secondary">Ratings detail</span>
              <span className="ml-2 font-mono text-xs text-text-tertiary">
                OVR {prospect.currentOvr} · POT {prospect.currentPot}
              </span>
            </summary>

            <div className="border-t border-border/30 bg-surface-2/30 px-4 py-5">
              <div className="mb-4 flex flex-wrap gap-2">
                <Pill variant="default">OVR {prospect.currentOvr}</Pill>
                <Pill variant="default">POT {prospect.currentPot}</Pill>
                {prospect.projectedPeakAge != null && (
                  <Pill variant="cyan">Peak Age {prospect.projectedPeakAge}</Pill>
                )}
                {upside != null && (
                  <Pill variant={upside >= 0 ? 'positive' : 'negative'}>
                    Upside {upside >= 0 ? '+' : ''}
                    {upside.toFixed(1)}
                  </Pill>
                )}
              </div>

              {projItems ? (
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  <Card>
                    <CardHeader>
                      <CardTitle>Current ratings</CardTitle>
                    </CardHeader>
                    <CardBody>
                      <BarRatings data={currentItems} height={280} max={100} />
                    </CardBody>
                  </Card>
                  <Card>
                    <CardHeader>
                      <CardTitle>Projected peak ratings</CardTitle>
                    </CardHeader>
                    <CardBody>
                      <BarRatings data={projItems} height={280} max={100} />
                    </CardBody>
                  </Card>
                </div>
              ) : (
                <Card>
                  <CardHeader>
                    <CardTitle>Current ratings</CardTitle>
                  </CardHeader>
                  <CardBody>
                    <BarRatings data={currentItems} height={280} max={100} />
                  </CardBody>
                </Card>
              )}
            </div>
          </details>
        </TD>
      </TR>
    </TBody>
  );
}
