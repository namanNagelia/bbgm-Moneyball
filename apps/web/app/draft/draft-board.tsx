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

export function DraftBoard({ snapshotId, prospects }: Props) {
  const [draftedMap, setDraftedMap] = useState<Record<number, boolean>>({});
  const [hideDrafted, setHideDrafted] = useState(false);

  useEffect(() => {
    const initial: Record<number, boolean> = {};
    for (const p of prospects) {
      if (isDraftedLocal(snapshotId, p.id)) initial[p.id] = true;
    }
    setDraftedMap(initial);
  }, [snapshotId, prospects]);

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
  const visible = hideDrafted
    ? prospects.filter((p) => !draftedMap[p.id])
    : prospects;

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
            <TH>Name</TH>
            <TH align="center">Pos</TH>
            <TH align="right">Age</TH>
            <TH align="right">True Value</TH>
            <TH align="right">Proj Peak</TH>
            <TH align="right">Peak Age</TH>
            <TH align="right">Upside</TH>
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
        <TD align="center">
          <DraftedToggle
            snapshotId={snapshotId}
            playerId={prospect.id}
            onChange={onToggle}
          />
        </TD>
      </TR>

      <TR className={drafted ? 'opacity-50' : ''}>
        <TD colSpan={9} className="p-0">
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
