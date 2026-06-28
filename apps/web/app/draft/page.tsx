import { getLatestSnapshotId } from '@/lib/db/queries/players';
import { getDraftProspects, getDraftYears } from '@/lib/db/queries/draft';
import type { DraftProspect } from '@/lib/db/queries/draft';
import { BarRatings } from '@/components/charts/bar-ratings';
import type { BarRatingItem } from '@/components/charts/bar-ratings';
import {
  PageHeading,
  SectionHeading,
  EmptyState,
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
  Button,
} from '@/components/ui';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface Props {
  searchParams: Promise<{ year?: string }>;
}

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

function ratingsToBarItems(ratings: Record<string, number>): BarRatingItem[] {
  return Object.entries(ratings).map(([key, value]) => ({
    label: RATING_LABELS[key] ?? key,
    value,
  }));
}

function isNormalizedRatings(proj: Record<string, number>): boolean {
  const vals = Object.values(proj);
  return vals.length > 0 && vals.every((v) => v >= 0 && v <= 1);
}

function projectedRatingsToBarItems(
  proj: Record<string, number>,
  normalized: boolean
): BarRatingItem[] {
  return Object.entries(proj).map(([key, value]) => ({
    label: RATING_LABELS[key] ?? key,
    value: normalized ? Math.round(value * 100) : value,
  }));
}

function ProspectRow({
  prospect,
  rank,
}: {
  prospect: DraftProspect;
  rank: number;
}) {
  const upside =
    prospect.projectedPeakTrueValue != null && prospect.currentTrueValue != null
      ? prospect.projectedPeakTrueValue - prospect.currentTrueValue
      : null;

  const currentItems = ratingsToBarItems(prospect.currentRatings);
  const normalized =
    prospect.projectedRatings != null
      ? isNormalizedRatings(prospect.projectedRatings)
      : false;
  const projItems =
    prospect.projectedRatings != null
      ? projectedRatingsToBarItems(prospect.projectedRatings, normalized)
      : null;

  return (
    <TBody>
      <TR>
        <TD mono className="text-text-tertiary w-10">
          {rank}
        </TD>
        <TD>
          <span className="font-medium text-text-primary">{prospect.name}</span>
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
        <TD align="right" mono className="text-cyan">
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
      </TR>

      <TR>
        <TD colSpan={8} className="p-0">
          <details className="group">
            <summary className="flex cursor-pointer list-none select-none items-center gap-2 px-3 py-2 transition-colors hover:bg-surface-2/40">
              <span className="font-display text-[10px] font-semibold uppercase tracking-[0.18em] text-text-tertiary transition-transform duration-150 group-open:rotate-90">
                ▶
              </span>
              <span className="font-display text-[10px] font-semibold uppercase tracking-[0.18em] text-text-secondary">
                Ratings detail
              </span>
              <span className="ml-2 font-mono text-[10px] text-text-tertiary">
                OVR {prospect.currentOvr} · POT {prospect.currentPot}
              </span>
            </summary>

            <div className="border-t border-border/30 bg-bg-deep/40 px-4 py-5">
              <div className="mb-4 flex flex-wrap gap-4">
                <Pill variant="default">OVR {prospect.currentOvr}</Pill>
                <Pill variant="default">POT {prospect.currentPot}</Pill>
                {prospect.projectedPeakAge != null && (
                  <Pill variant="cyan">Peak Age {prospect.projectedPeakAge}</Pill>
                )}
                {upside != null && (
                  <Pill variant={upside >= 0 ? 'positive' : 'negative'}>
                    Upside {upside >= 0 ? '+' : ''}{upside.toFixed(1)}
                  </Pill>
                )}
              </div>

              {projItems ? (
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  <div>
                    <p className="overline mb-2">Current Ratings</p>
                    <BarRatings data={currentItems} height={280} max={100} />
                  </div>
                  <div>
                    <p className="overline mb-2">Projected Peak Ratings</p>
                    <BarRatings data={projItems} height={280} max={100} />
                  </div>
                </div>
              ) : (
                <div>
                  <p className="overline mb-2">Current Ratings</p>
                  <BarRatings data={currentItems} height={280} max={100} />
                </div>
              )}
            </div>
          </details>
        </TD>
      </TR>
    </TBody>
  );
}

export default async function DraftPage({ searchParams }: Props) {
  const params = await searchParams;

  const sid = getLatestSnapshotId();
  if (sid == null) {
    return (
      <>
        <PageHeading overline="Scouting" title="Draft Board" />
        <EmptyState
          title="No snapshot loaded"
          description="Import a BBGM league export to see draft prospects."
          cta={{ href: '/import', label: 'Import league export' }}
        />
      </>
    );
  }

  const draftYears = await getDraftYears(sid);
  const selectedYear = params.year ? parseInt(params.year, 10) : undefined;
  const prospects = await getDraftProspects(sid, selectedYear);

  const yearLabel = selectedYear ? `Class of ${selectedYear}` : 'All prospects';

  return (
    <>
      <PageHeading
        overline="Scouting"
        title="Draft Board"
        subtitle={`${yearLabel} · ${prospects.length} prospect${prospects.length !== 1 ? 's' : ''}`}
        actions={
          draftYears.length > 0 ? (
            <form method="get" className="flex items-center gap-3">
              <label
                htmlFor="year-select"
                className="font-display text-[11px] font-semibold uppercase tracking-[0.18em] text-text-secondary"
              >
                Draft year
              </label>
              <select
                id="year-select"
                name="year"
                defaultValue={selectedYear ?? ''}
                className="border border-border bg-bg-deep px-3 py-2 font-mono text-sm text-text-primary focus:border-cyan focus:outline-none transition-colors"
              >
                <option value="">All years</option>
                {draftYears.map((y) => (
                  <option key={y} value={String(y)}>
                    {y}
                  </option>
                ))}
              </select>
              <Button type="submit" variant="secondary" size="sm">
                Filter
              </Button>
            </form>
          ) : undefined
        }
      />

      {prospects.length === 0 ? (
        <EmptyState
          title="No draft prospects"
          description={
            draftYears.length === 0
              ? 'Run the sidecar /project/draft script to populate projections.'
              : 'No prospects found for the selected draft year.'
          }
        />
      ) : (
        <section>
          <SectionHeading
            overline="Prospects"
            title="Board"
            subtitle="Click a row to expand ratings comparison."
            className="mb-5"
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
              </TR>
            </THead>
            {prospects.map((p, i) => (
              <ProspectRow key={p.id} prospect={p} rank={i + 1} />
            ))}
          </DataTable>
        </section>
      )}
    </>
  );
}
