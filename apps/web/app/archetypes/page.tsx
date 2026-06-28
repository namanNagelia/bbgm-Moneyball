export const dynamic = 'force-dynamic';

import Link from 'next/link';
import { getLatestSnapshotId } from '@/lib/db/queries/players';
import { getArchetypeSummaries } from '@/lib/db/queries/archetypes';
import { ArchetypeBar } from './archetype-bar';
import {
  PageHeading,
  EmptyState,
  Card,
  CardHeader,
  CardTitle,
  CardBody,
  Pill,
  DataTable,
  THead,
  TBody,
  TR,
  TH,
  TD,
} from '@/components/ui';

export default function ArchetypesPage() {
  const sid = getLatestSnapshotId();
  if (sid == null) {
    return (
      <>
        <PageHeading overline="Analytics" title="Archetypes" />
        <EmptyState
          title="No snapshot loaded"
          description="Import a BBGM league export to see archetype data."
          cta={{ href: '/import', label: 'Import league export' }}
        />
      </>
    );
  }

  const archetypes = getArchetypeSummaries(sid);
  const totalPlayers = archetypes.reduce((sum, a) => sum + a.count, 0);

  if (archetypes.length === 0) {
    return (
      <>
        <PageHeading overline="Analytics" title="Archetypes" />
        <EmptyState
          title="No archetypes assigned"
          description="Run the /archetype/assign sidecar script to generate archetypes."
        />
      </>
    );
  }

  return (
    <>
      <PageHeading
        overline="Analytics"
        title="Archetypes"
        subtitle={`${archetypes.length} distinct archetypes · ${totalPlayers} players assigned`}
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {archetypes.map((arch) => (
          <Card key={arch.name} stripe="cyan">
            <CardHeader>
              <CardTitle>{arch.name}</CardTitle>
              <Pill variant="cyan" size="xs">
                {arch.count} players
              </Pill>
            </CardHeader>

            <CardBody className="pb-3">
              <p className="overline mb-3">Avg Raw Ratings</p>
              <ArchetypeBar avgRatings={arch.avgRatings} />
            </CardBody>

            <div className="border-t border-border/40">
              <div className="px-5 pb-1 pt-3">
                <p className="overline mb-2">Top Players by True Value</p>
              </div>
              <DataTable>
                <THead>
                  <TR>
                    <TH>#</TH>
                    <TH>Player</TH>
                    <TH>Team</TH>
                    <TH align="right">True Value</TH>
                  </TR>
                </THead>
                <TBody>
                  {arch.topPlayers.map((p, i) => (
                    <TR key={p.id}>
                      <TD mono className="text-text-tertiary w-8">
                        {i + 1}
                      </TD>
                      <TD>
                        <Link
                          href={`/players/${p.id}`}
                          className="text-text-primary hover:text-cyan transition-colors"
                        >
                          {p.name}
                        </Link>
                      </TD>
                      <TD>
                        <span className="font-mono text-[10px] uppercase tracking-wider text-text-tertiary">
                          {p.teamAbbr ?? '—'}
                        </span>
                      </TD>
                      <TD align="right" mono className="text-cyan">
                        {p.trueValue != null ? p.trueValue.toFixed(1) : '—'}
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </DataTable>
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
