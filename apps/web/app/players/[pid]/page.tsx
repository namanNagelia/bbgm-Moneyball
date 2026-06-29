import { notFound } from 'next/navigation';
import Link from 'next/link';
import {
  getPlayerById,
  getPlayerTrajectory,
  resolveLatestPlayerIdByBbgmPid,
} from '@/lib/db/queries/player-detail';
import { computeComposites, LEAGUE_AVG_COMPOSITES } from '@/lib/composites';
import { RadarComposites } from '@/components/charts/radar-composites';
import { BarRatings } from '@/components/charts/bar-ratings';
import { LineDevTrajectory } from '@/components/charts/line-dev-trajectory';
import {
  Card,
  CardHeader,
  CardTitle,
  CardBody,
  StatBlock,
  Pill,
  PositionPill,
  DataTable,
  THead,
  TBody,
  TR,
  TH,
  TD,
  SectionHeading,
  InfoTooltip,
} from '@/components/ui';

export const dynamic = 'force-dynamic';

const RAW_RATING_KEYS = [
  'hgt', 'stre', 'spd', 'jmp', 'endu',
  'ins', 'dnk', 'ft', 'fg', 'tp',
  'oiq', 'diq', 'drb', 'pss', 'reb',
] as const;

type RoleGroup = 'guard' | 'wing' | 'big';

const POS_TO_GROUP: Record<string, RoleGroup> = {
  PG: 'guard', SG: 'guard', G: 'guard',
  SF: 'wing',  GF: 'wing',  F: 'wing',
  PF: 'big',   FC: 'big',   C: 'big',
};

const CORE_BY_GROUP: Record<RoleGroup, Array<{ key: string; label: string }>> = {
  guard: [
    { key: 'shootingThreePointer', label: '3-pt shooting' },
    { key: 'shootingMidRange',     label: 'Mid-range' },
    { key: 'dribbling',            label: 'Ball-handling' },
    { key: 'passing',              label: 'Passing' },
    { key: 'usage',                label: 'Usage' },
    { key: 'defensePerimeter',     label: 'Perimeter D' },
    { key: 'stealing',             label: 'Stealing' },
    { key: 'athleticism',          label: 'Athleticism' },
  ],
  wing: [
    { key: 'shootingThreePointer', label: '3-pt shooting' },
    { key: 'shootingAtRim',        label: 'At-rim finishing' },
    { key: 'defensePerimeter',     label: 'Perimeter D' },
    { key: 'defense',              label: 'Defense' },
    { key: 'passing',              label: 'Passing' },
    { key: 'rebounding',           label: 'Rebounding' },
    { key: 'usage',                label: 'Usage' },
    { key: 'athleticism',          label: 'Athleticism' },
  ],
  big: [
    { key: 'shootingAtRim',        label: 'At-rim finishing' },
    { key: 'shootingLowPost',      label: 'Post scoring' },
    { key: 'defenseInterior',      label: 'Interior D' },
    { key: 'rebounding',           label: 'Rebounding' },
    { key: 'blocking',             label: 'Blocking' },
    { key: 'drawingFouls',         label: 'Drawing fouls' },
    { key: 'defense',              label: 'Defense' },
    { key: 'athleticism',          label: 'Athleticism' },
  ],
};

function coreCompositesForPos(pos: string): Array<{ key: string; label: string }> {
  const group = POS_TO_GROUP[pos?.toUpperCase()] ?? 'wing';
  return CORE_BY_GROUP[group];
}

function groupLabel(pos: string): string {
  const group = POS_TO_GROUP[pos?.toUpperCase()] ?? 'wing';
  return group === 'guard' ? 'Guard' : group === 'big' ? 'Big' : 'Wing';
}

const KEY_COMPOSITE_LABELS: Array<{ key: string; label: string }> = [
  { key: 'shootingThreePointer', label: '3-pt shooting' },
  { key: 'shootingAtRim',        label: 'At-rim finishing' },
  { key: 'shootingLowPost',      label: 'Post scoring' },
  { key: 'shootingMidRange',     label: 'Mid-range' },
  { key: 'usage',                label: 'Usage' },
  { key: 'passing',              label: 'Passing' },
  { key: 'dribbling',            label: 'Ball-handling' },
  { key: 'drawingFouls',         label: 'Drawing fouls' },
  { key: 'defense',              label: 'Overall defense' },
  { key: 'defenseInterior',      label: 'Interior defense' },
  { key: 'defensePerimeter',     label: 'Perimeter defense' },
  { key: 'stealing',             label: 'Stealing' },
  { key: 'blocking',             label: 'Blocking' },
  { key: 'rebounding',           label: 'Rebounding' },
  { key: 'athleticism',          label: 'Athleticism' },
];

interface KeyComposite {
  key: string;
  label: string;
  value: number;
  leagueAvg: number;
  delta: number;
}

function pickKeyComposites(
  comp: Record<string, number>,
  leagueAvg: Record<string, number>,
  topN = 6,
): KeyComposite[] {
  const items: KeyComposite[] = KEY_COMPOSITE_LABELS.map(({ key, label }) => {
    const value = comp[key] ?? 0;
    const avg = leagueAvg[key] ?? 0.5;
    return { key, label, value, leagueAvg: avg, delta: value - avg };
  });
  return items
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
    .slice(0, topN);
}

function buildCoreComposites(
  comp: Record<string, number>,
  leagueAvg: Record<string, number>,
  pos: string,
): KeyComposite[] {
  return coreCompositesForPos(pos).map(({ key, label }) => {
    const value = comp[key] ?? 0;
    const avg = leagueAvg[key] ?? 0.5;
    return { key, label, value, leagueAvg: avg, delta: value - avg };
  });
}

function pct(num: number, den: number): string {
  return den > 0 ? `${((num / den) * 100).toFixed(1)}%` : '—';
}

function dollars(n: number): string {
  return `$${(n / 1e6).toFixed(1)}M`;
}

export default async function PlayerDetailPage({
  params,
}: {
  params: Promise<{ pid: string }>;
}) {
  const { pid } = await params;
  const bbgmPid = Number(pid);
  const resolved = resolveLatestPlayerIdByBbgmPid(bbgmPid);
  if (resolved == null) notFound();
  const player = getPlayerById(resolved);
  if (!player) notFound();

  const comp = computeComposites(player.ratings);
  const radarData = (Object.keys(comp) as (keyof typeof comp)[]).map((k) => ({
    label: k,
    player: comp[k],
    leagueAvg: LEAGUE_AVG_COMPOSITES[k],
  }));
  const compRecord = comp as unknown as Record<string, number>;
  const avgRecord = LEAGUE_AVG_COMPOSITES as unknown as Record<string, number>;
  const keyComposites = pickKeyComposites(compRecord, avgRecord);
  const coreComposites = buildCoreComposites(compRecord, avgRecord, player.pos);
  const positionGroup = groupLabel(player.pos);
  const barData = RAW_RATING_KEYS.map((k) => ({
    label: k,
    value: player.ratings[k],
  }));
  const trajectory = getPlayerTrajectory(player.bbgmPid);

  return (
    <>
      <div className="mb-4">
        <Link
          href="/players"
          className="font-display text-[11px] font-semibold uppercase tracking-[0.18em] text-text-secondary hover:text-cyan"
        >
          ← Players
        </Link>
      </div>

      <Card glow stripe="cyan" className="mb-8">
        <div className="flex flex-col gap-6 px-6 py-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <PositionPill pos={player.pos} />
              <span className="font-mono text-[11px] uppercase tracking-wider text-text-tertiary">
                {player.teamAbbr ?? 'Free agent'} · age {player.age}
              </span>
              {player.archetype && (
                <Pill variant="cyan">{player.archetype}</Pill>
              )}
            </div>
            <h1 className="font-display text-5xl font-bold uppercase leading-none tracking-[0.02em] text-text-primary sm:text-6xl">
              {player.name}
            </h1>
            {player.contractAmount != null && (
              <p className="font-mono text-xs uppercase tracking-wider text-text-secondary">
                {dollars(player.contractAmount)} / yr · through {player.contractExp}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-6 sm:gap-10">
            <StatBlock
              label="OVR"
              value={player.ovr}
              size="lg"
              hint={
                <>
                  BBGM&apos;s overall rating (0&ndash;100), a weighted blend of
                  all 15 raw ratings.
                </>
              }
            />
            <StatBlock
              label="True Val"
              value={player.trueValue != null ? player.trueValue.toFixed(1) : '—'}
              tone="cyan"
              size="lg"
              hint={
                <>
                  Sim-aware value score: estimated points produced per 100
                  possessions, summed across offense, defense, rebounding,
                  durability, and foul risk. Computed from the 21 composite
                  ratings the BBGM simulator actually consumes.
                </>
              }
            />
          </div>
        </div>
      </Card>

      <section className="mb-6">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <CardTitle>Core impact composites · {positionGroup}</CardTitle>
              <InfoTooltip>
                Position-specific: the 8 composites that drive the most sim
                production for a {positionGroup.toLowerCase()}. Same 8 shown
                across every {positionGroup.toLowerCase()} so they compare
                apples-to-apples; switches set for guards / wings / bigs.
              </InfoTooltip>
            </div>
            <span className="text-xs text-text-tertiary">player &middot; league avg</span>
          </CardHeader>
          <CardBody>
            <div className="grid grid-cols-2 gap-5 sm:grid-cols-4 lg:grid-cols-8">
              {coreComposites.map((k) => (
                <StatBlock
                  key={k.key}
                  label={k.label}
                  value={k.value.toFixed(2)}
                  sub={`avg ${k.leagueAvg.toFixed(2)} · ${k.delta >= 0 ? '+' : ''}${k.delta.toFixed(2)}`}
                  tone={k.delta >= 0 ? 'positive' : 'negative'}
                  size="sm"
                />
              ))}
            </div>
          </CardBody>
        </Card>
      </section>

      <section className="mb-10">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <CardTitle>Key composites</CardTitle>
              <InfoTooltip>
                The composites where this player diverges most from the league
                baseline &mdash; their biggest strengths and weaknesses,
                ranked by absolute deviation. Per-player.
              </InfoTooltip>
            </div>
            <span className="text-xs text-text-tertiary">
              biggest spikes &middot; player &middot; league avg
            </span>
          </CardHeader>
          <CardBody>
            <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-6">
              {keyComposites.map((k) => (
                <StatBlock
                  key={k.key}
                  label={k.label}
                  value={k.value.toFixed(2)}
                  sub={`avg ${k.leagueAvg.toFixed(2)} · ${k.delta >= 0 ? '+' : ''}${k.delta.toFixed(2)}`}
                  tone={k.delta >= 0 ? 'positive' : 'negative'}
                  size="sm"
                />
              ))}
            </div>
          </CardBody>
        </Card>
      </section>

      <section className="mb-10 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <CardTitle>All composites vs league avg</CardTitle>
              <InfoTooltip>
                21 composite ratings ported from BBGM&apos;s sim engine
                (constants.basketball.ts). The accent polygon is this player;
                the gray outline is the league baseline. A spike toward an
                axis means they&apos;re elite at that skill in actual
                gameplay &mdash; not just the OVR label.
              </InfoTooltip>
            </div>
            <span className="text-xs text-text-tertiary">
              what the sim consumes
            </span>
          </CardHeader>
          <CardBody>
            <RadarComposites data={radarData} playerName={player.name} />
          </CardBody>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Raw ratings</CardTitle>
            <span className="text-xs text-text-tertiary">0–100</span>
          </CardHeader>
          <CardBody>
            <BarRatings data={barData} max={100} />
          </CardBody>
        </Card>
      </section>

      {trajectory.length > 1 && (
        <section className="mb-10">
          <Card>
            <CardHeader>
              <CardTitle>Development trajectory</CardTitle>
            </CardHeader>
            <CardBody>
              <LineDevTrajectory data={trajectory} />
            </CardBody>
          </Card>
        </section>
      )}

      {player.stats.length > 0 && (
        <section>
          <SectionHeading overline="Box score" title="Recent seasons" className="mb-4" />
          <DataTable>
            <THead>
              <TR>
                <TH>Season</TH>
                <TH align="center">Team</TH>
                <TH align="right">GP</TH>
                <TH align="right">MIN</TH>
                <TH align="right">PTS</TH>
                <TH align="right">REB</TH>
                <TH align="right">AST</TH>
                <TH align="right">STL</TH>
                <TH align="right">BLK</TH>
                <TH align="right">TOV</TH>
                <TH align="right">FG%</TH>
                <TH align="right">3P%</TH>
                <TH align="right">FT%</TH>
                <TH align="right">PER</TH>
              </TR>
            </THead>
            <TBody>
              {player.stats.map((s) => (
                <TR key={`${s.season}-${s.teamAbbr}`}>
                  <TD mono className="text-cyan">{s.season}</TD>
                  <TD align="center">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-text-secondary">
                      {s.teamAbbr}
                    </span>
                  </TD>
                  <TD align="right" mono className="text-text-secondary">{s.gp}</TD>
                  <TD align="right" mono className="text-text-secondary">{s.min.toFixed(1)}</TD>
                  <TD align="right" mono className="text-text-primary">{s.pts.toFixed(1)}</TD>
                  <TD align="right" mono>{s.reb.toFixed(1)}</TD>
                  <TD align="right" mono>{s.ast.toFixed(1)}</TD>
                  <TD align="right" mono>{s.stl.toFixed(1)}</TD>
                  <TD align="right" mono>{s.blk.toFixed(1)}</TD>
                  <TD align="right" mono className="text-text-secondary">{s.tov.toFixed(1)}</TD>
                  <TD align="right" mono>{pct(s.fgm, s.fga)}</TD>
                  <TD align="right" mono>{pct(s.tpm, s.tpa)}</TD>
                  <TD align="right" mono>{pct(s.ftm, s.fta)}</TD>
                  <TD align="right" mono className="text-cyan">{s.per.toFixed(1)}</TD>
                </TR>
              ))}
            </TBody>
          </DataTable>
        </section>
      )}
    </>
  );
}
