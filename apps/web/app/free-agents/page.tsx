import Link from 'next/link';
import { getLatestSnapshotId } from '@/lib/db/queries/players';
import { getFreeAgents } from '@/lib/db/queries/free-agents';
import type { FreeAgent } from '@/lib/db/queries/free-agents';
import { ScatterValue } from '@/components/charts/scatter-value';
import type { ScatterPoint } from '@/components/charts/scatter-value';
import {
  PageHeading,
  EmptyState,
  SectionHeading,
  Card,
  CardHeader,
  CardTitle,
  CardBody,
  DataTable,
  THead,
  TBody,
  TR,
  TH,
  TD,
  Delta,
  PositionPill,
} from '@/components/ui';

export const dynamic = 'force-dynamic';

function fmtM(val: number | null): string {
  if (val == null) return '—';
  return `$${(val / 1000).toFixed(1)}M`;
}

function sortedFAs(rows: FreeAgent[]): FreeAgent[] {
  return [...rows].sort((a, b) => {
    const av = a.trueValue ?? -Infinity;
    const bv = b.trueValue ?? -Infinity;
    return bv - av;
  });
}

export default async function FreeAgentsPage() {
  const sid = getLatestSnapshotId();
  if (sid == null) {
    return (
      <>
        <PageHeading overline="Market" title="Free Agents" />
        <EmptyState
          title="No snapshot loaded"
          description="Import a BBGM league export to see the free agent market."
          cta={{ href: '/import', label: 'Import league export' }}
        />
      </>
    );
  }

  const fas = await getFreeAgents(sid);
  const sorted = sortedFAs(fas);

  const valueVsCap: ScatterPoint[] = fas
    .filter((fa) => fa.trueValue != null && fa.capHold != null)
    .map((fa) => ({
      x: fa.capHold! / 1000,
      y: fa.trueValue!,
      label: fa.name,
    }));

  const valueVsAge: ScatterPoint[] = fas
    .filter((fa) => fa.trueValue != null)
    .map((fa) => ({
      x: fa.age,
      y: fa.trueValue!,
      label: fa.name,
    }));

  return (
    <>
      <PageHeading
        overline="Market"
        title="Free Agents"
        subtitle={`${fas.length} players available in the latest snapshot. Sorted by True Value.`}
      />

      {sorted.length === 0 ? (
        <EmptyState
          title="No free agents"
          description="No players are on the market in this snapshot."
        />
      ) : (
        <section className="mb-12">
          <SectionHeading
            overline="FA market"
            title="Available Players"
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
                <TH align="right">Cap Hold</TH>
                <TH align="right">Exp</TH>
              </TR>
            </THead>
            <TBody>
              {sorted.map((fa) => {
                const delta = fa.trueValue != null ? fa.trueValue - fa.ovr : null;
                return (
                  <TR key={fa.id}>
                    <TD>
                      <Link
                        href={`/players/${fa.id}`}
                        className="text-text-primary hover:text-cyan transition-colors"
                      >
                        {fa.name}
                      </Link>
                    </TD>
                    <TD align="center">
                      <PositionPill pos={fa.pos} />
                    </TD>
                    <TD align="right" mono className="text-text-secondary">
                      {fa.age}
                    </TD>
                    <TD align="right" mono className="text-text-secondary">
                      {fa.ovr}
                    </TD>
                    <TD align="right" mono className="text-cyan">
                      {fa.trueValue != null ? fa.trueValue.toFixed(1) : '—'}
                    </TD>
                    <TD align="right">
                      <Delta value={delta} />
                    </TD>
                    <TD align="right" mono className="text-text-secondary">
                      {fmtM(fa.capHold)}
                    </TD>
                    <TD align="right" mono className="text-text-secondary">
                      {fa.contractExp ?? '—'}
                    </TD>
                  </TR>
                );
              })}
            </TBody>
          </DataTable>
        </section>
      )}

      <section className="mb-12 space-y-5">
        <SectionHeading overline="Visual analysis" title="Market Charts" />
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Value vs Cap Hold</CardTitle>
              <span className="font-mono text-[10px] uppercase tracking-wider text-text-tertiary">
                bargains: upper-left
              </span>
            </CardHeader>
            <CardBody>
              <ScatterValue
                data={valueVsCap}
                xLabel="Cap Hold ($M)"
                yLabel="True Value"
                height={320}
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Value vs Age</CardTitle>
              <span className="font-mono text-[10px] uppercase tracking-wider text-text-tertiary">
                aging stars: upper-right
              </span>
            </CardHeader>
            <CardBody>
              <ScatterValue
                data={valueVsAge}
                xLabel="Age"
                yLabel="True Value"
                height={320}
              />
            </CardBody>
          </Card>
        </div>
      </section>
    </>
  );
}
