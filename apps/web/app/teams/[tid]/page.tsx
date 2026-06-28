import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTeamDetail, getLatestSnapshotId } from '@/lib/db/queries/teams';
import {
  PageHeading,
  SectionHeading,
  EmptyState,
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
  Delta,
} from '@/components/ui';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ tid: string }>;
}

function dollars(n: number): string {
  return `$${n.toFixed(1)}M`;
}

export default async function TeamDetailPage({ params }: Props) {
  const { tid: tidStr } = await params;
  const tid = Number(tidStr);

  const snapshotId = getLatestSnapshotId();
  if (snapshotId == null) {
    return (
      <>
        <PageHeading overline="Team" title="Team Detail" />
        <EmptyState
          title="No snapshot loaded"
          description="Import a BBGM league export to see team data."
          cta={{ href: '/import', label: 'Import league export' }}
        />
      </>
    );
  }

  const detail = getTeamDetail(snapshotId, tid);
  if (!detail) notFound();

  const { team, roster, archetypeBreakdown } = detail;

  const ovrSum = roster.reduce((s, p) => s + p.ovr, 0);
  const trueValueSum = roster.reduce((s, p) => s + (p.trueValue ?? 0), 0);
  const delta = trueValueSum - ovrSum;

  const capPct = team.capMax > 0 ? (team.capUsed / team.capMax) * 100 : 0;
  const capTone = capPct >= 100 ? 'negative' : capPct >= 90 ? 'amber' : 'positive';

  return (
    <>
      <div className="mb-6">
        <Link
          href="/teams"
          className="font-display text-[11px] font-semibold uppercase tracking-[0.18em] text-text-secondary hover:text-cyan"
        >
          ← Teams
        </Link>
      </div>

      <PageHeading
        overline="Team"
        title={`${team.region} ${team.name}`}
        subtitle={team.abbrev}
      />

      <section className="mb-10">
        <Card glow stripe={delta >= 0 ? 'positive' : 'negative'}>
          <div className="grid grid-cols-2 gap-6 px-6 py-6 sm:grid-cols-3 lg:grid-cols-6">
            <StatBlock label="Σ OVR" value={ovrSum.toFixed(0)} size="md" />
            <StatBlock
              label="Σ True Value"
              value={trueValueSum.toFixed(1)}
              tone="cyan"
              size="md"
            />
            <StatBlock
              label="Δ"
              value={<Delta value={delta} digits={1} />}
              size="md"
            />
            <StatBlock label="Roster" value={roster.length} size="md" />
            <StatBlock
              label="Cap Used"
              value={dollars(team.capUsed)}
              tone={capTone}
              size="md"
            />
            <StatBlock
              label="Cap Max"
              value={dollars(team.capMax)}
              size="md"
            />
          </div>

          <div className="border-t border-border/40 px-6 pb-4 pt-3">
            <div className="flex items-center justify-between mb-1.5">
              <span className="font-display text-[10px] font-semibold uppercase tracking-[0.18em] text-text-tertiary">
                Cap usage
              </span>
              <span className="font-mono text-[11px] text-text-secondary">
                {capPct.toFixed(0)}%
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden bg-bg-deep">
              <div
                className="h-full transition-all"
                style={{
                  width: `${Math.min(capPct, 100).toFixed(1)}%`,
                  background:
                    capPct >= 100
                      ? 'var(--color-negative)'
                      : capPct >= 90
                      ? 'var(--color-amber)'
                      : 'var(--color-positive)',
                }}
              />
            </div>
          </div>
        </Card>
      </section>

      {archetypeBreakdown.length > 0 && (
        <section className="mb-10">
          <SectionHeading
            overline="Roster composition"
            title="Archetypes"
            className="mb-4"
          />
          <div className="flex flex-wrap gap-2">
            {archetypeBreakdown.map(({ archetype, count }) => (
              <Pill key={archetype} variant="cyan">
                {count} × {archetype}
              </Pill>
            ))}
          </div>
        </section>
      )}

      <section>
        <SectionHeading
          overline="Players"
          title="Roster"
          subtitle="Top 5 by True Value are highlighted as starters."
          className="mb-5"
        />
        <DataTable>
          <THead>
            <TR>
              <TH>Player</TH>
              <TH align="center">Pos</TH>
              <TH align="right">Age</TH>
              <TH align="right">OVR</TH>
              <TH align="right">True Value</TH>
              <TH align="right">Δ</TH>
              <TH>Archetype</TH>
              <TH align="right">Contract</TH>
              <TH align="right">Exp</TH>
            </TR>
          </THead>
          <TBody>
            {roster.map((player, idx) => {
              const isStarter = idx < 5;
              const playerDelta =
                player.trueValue != null ? player.trueValue - player.ovr : null;
              return (
                <TR key={player.id} highlight={isStarter}>
                  <TD>
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/players/${player.id}`}
                        className="text-text-primary hover:text-cyan transition-colors"
                      >
                        {player.name}
                      </Link>
                      {isStarter && (
                        <Pill variant="cyan" size="xs">
                          Starter
                        </Pill>
                      )}
                    </div>
                  </TD>
                  <TD align="center">
                    <PositionPill pos={player.pos} />
                  </TD>
                  <TD align="right" mono className="text-text-secondary">
                    {player.age}
                  </TD>
                  <TD align="right" mono className="text-text-secondary">
                    {player.ovr}
                  </TD>
                  <TD align="right" mono className="text-cyan">
                    {player.trueValue != null ? player.trueValue.toFixed(1) : '—'}
                  </TD>
                  <TD align="right">
                    <Delta value={playerDelta} />
                  </TD>
                  <TD>
                    {player.archetype ? (
                      <span className="font-display text-[11px] uppercase tracking-[0.14em] text-text-secondary">
                        {player.archetype}
                      </span>
                    ) : (
                      <span className="text-text-tertiary">—</span>
                    )}
                  </TD>
                  <TD align="right" mono className="text-text-secondary">
                    {player.contractAmount != null
                      ? `$${player.contractAmount.toFixed(1)}M`
                      : '—'}
                  </TD>
                  <TD align="right" mono className="text-text-secondary">
                    {player.contractExp ?? '—'}
                  </TD>
                </TR>
              );
            })}
          </TBody>
        </DataTable>
      </section>
    </>
  );
}
