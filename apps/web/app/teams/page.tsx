import Link from 'next/link';
import { getTeamsForLatestSnapshot } from '@/lib/db/queries/teams';
import {
  PageHeading,
  EmptyState,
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

export default function TeamsPage() {
  const teams = getTeamsForLatestSnapshot();

  if (teams.length === 0) {
    return (
      <>
        <PageHeading overline="League" title="Teams" />
        <EmptyState
          title="No snapshot loaded"
          description="Import a BBGM league export to populate team data."
          cta={{ href: '/import', label: 'Import league export' }}
        />
      </>
    );
  }

  const sorted = [...teams].sort((a, b) => b.trueValueSum - a.trueValueSum);

  return (
    <>
      <PageHeading
        overline="League"
        title="Teams"
        subtitle={`${sorted.length} franchises ranked by True Value sum.`}
      />

      <DataTable>
        <THead>
          <TR>
            <TH>#</TH>
            <TH>Team</TH>
            <TH align="right">Roster</TH>
            <TH align="right">Σ OVR</TH>
            <TH align="right">Σ True Value</TH>
            <TH align="right">Δ</TH>
          </TR>
        </THead>
        <TBody>
          {sorted.map((team, idx) => (
            <TR key={team.tid}>
              <TD mono className="text-text-tertiary w-10">
                {idx + 1}
              </TD>
              <TD>
                <div className="flex items-center gap-2">
                  <Link
                    href={`/teams/${team.tid}`}
                    className="font-medium text-text-primary hover:text-cyan transition-colors"
                  >
                    {team.region} {team.name}
                  </Link>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-text-tertiary">
                    {team.abbrev}
                  </span>
                </div>
              </TD>
              <TD align="right" mono className="text-text-secondary">
                {team.rosterSize}
              </TD>
              <TD align="right" mono>
                {team.ovrSum.toFixed(0)}
              </TD>
              <TD align="right" mono className="text-cyan">
                {team.trueValueSum.toFixed(1)}
              </TD>
              <TD align="right">
                <Delta value={team.delta} />
              </TD>
            </TR>
          ))}
        </TBody>
      </DataTable>
    </>
  );
}
