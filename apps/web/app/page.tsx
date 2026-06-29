import Link from 'next/link';
import { getDashboardData, type PlayerSnippet } from '@/lib/db/queries/dashboard';
import { RecomputeButton } from '@/components/recompute-button';
import {
  PageHeading,
  SectionHeading,
  Card,
  CardHeader,
  CardTitle,
  CardBody,
  StatBlock,
  EmptyState,
  PositionPill,
  DataTable,
  THead,
  TBody,
  TR,
  TH,
  TD,
  InfoTooltip,
} from '@/components/ui';

export const dynamic = 'force-dynamic';

function fmtDateTime(d: string): string {
  return new Date(d).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function fmtDollars(n: number): string {
  if (n <= 0) return '—';
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  return `$${(n / 1000).toFixed(0)}K`;
}

function TopTable({
  rows,
  rightCol,
  rightLabel,
  rightTooltip,
}: {
  rows: PlayerSnippet[];
  rightCol: (p: PlayerSnippet) => React.ReactNode;
  rightLabel: string;
  rightTooltip?: React.ReactNode;
}) {
  if (rows.length === 0) {
    return (
      <CardBody>
        <p className="text-sm text-text-secondary">No data yet.</p>
      </CardBody>
    );
  }
  return (
    <DataTable>
      <THead>
        <TR>
          <TH>Player</TH>
          <TH align="center">Pos</TH>
          <TH align="right">Age</TH>
          <TH align="right">True Val</TH>
          <TH align="right">Contract</TH>
          <TH align="right">
            <span className="inline-flex items-center gap-1">
              {rightLabel}
              {rightTooltip && <InfoTooltip>{rightTooltip}</InfoTooltip>}
            </span>
          </TH>
        </TR>
      </THead>
      <TBody>
        {rows.map((p) => (
          <TR key={p.id}>
            <TD>
              <Link
                href={`/players/${p.bbgmPid}`}
                className="text-text-primary hover:text-accent"
              >
                {p.name}
              </Link>
              {p.teamAbbr && (
                <span className="ml-2 font-mono text-[10px] uppercase tracking-wider text-text-tertiary">
                  {p.teamAbbr}
                </span>
              )}
            </TD>
            <TD align="center">
              <PositionPill pos={p.pos} />
            </TD>
            <TD align="right" mono className="text-text-secondary">
              {p.age}
            </TD>
            <TD align="right" mono>
              {p.trueValue.toFixed(1)}
            </TD>
            <TD align="right" mono className="text-text-secondary">
              {fmtDollars(p.contractAmount)}
            </TD>
            <TD align="right" mono>
              {rightCol(p)}
            </TD>
          </TR>
        ))}
      </TBody>
    </DataTable>
  );
}

const QUICK_LINKS = [
  { href: '/players',     label: 'Players',     desc: 'Full roster analytics' },
  { href: '/draft',       label: 'Draft',       desc: 'Peak projections' },
  { href: '/free-agents', label: 'Free Agents', desc: 'Bargain hunting' },
  { href: '/lineups',     label: 'Lineups',     desc: 'Synergy builder' },
  { href: '/archetypes',  label: 'Archetypes',  desc: 'Role distribution' },
];

export default function DashboardPage() {
  const data = getDashboardData();

  if (!data.latestSnapshot) {
    return (
      <>
        <PageHeading
          overline="Front office"
          title="Welcome to BBGM Moneyball"
          subtitle="Sim-aware analytics for your league. Import an export to begin."
        />
        <EmptyState
          title="No snapshot loaded"
          description="Drop your BBGM league JSON export to populate the dashboard."
          cta={{ href: '/import', label: 'Import league export' }}
        />
      </>
    );
  }

  const { latestSnapshot, topByTrueValue, topUnderpriced, recentImports } = data;

  return (
    <>
      <PageHeading
        overline={`Season ${latestSnapshot.season}`}
        title="Overview"
        subtitle="Top players by sim-aware true value, and the best bargains by dollar."
      />

      <section className="mb-10">
        <Card>
          <div className="grid grid-cols-2 gap-6 px-6 py-6 sm:grid-cols-4 sm:gap-8 lg:grid-cols-5">
            <StatBlock
              label="Season"
              value={latestSnapshot.season}
              tone="cyan"
              size="lg"
            />
            <StatBlock label="Players" value={latestSnapshot.playerCount} />
            <StatBlock label="Teams" value={latestSnapshot.teamCount} />
            <StatBlock
              label="Imported"
              value={
                <span className="font-sans text-base font-normal text-text-primary">
                  {fmtDateTime(latestSnapshot.importedAt)}
                </span>
              }
              size="sm"
            />
            <div className="col-span-2 flex items-end justify-end gap-2 sm:col-span-1 lg:col-span-1">
              <RecomputeButton label="Recompute" />
              <Link
                href="/players"
                className="inline-flex items-center rounded-md border border-accent bg-accent px-4 py-2 text-sm font-medium text-bg transition-colors hover:bg-accent-bright"
              >
                Browse roster →
              </Link>
            </div>
          </div>
        </Card>
      </section>

      <section className="mb-10 space-y-5">
        <SectionHeading
          overline="Leaderboards"
          title="Top players"
          subtitle="Best players in the league by true value, and best bang-for-buck by contract."
        />
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <CardTitle>Top by true value</CardTitle>
                <InfoTooltip>
                  The 10 highest true-value active players in the league.
                  True value is a sim-aware production estimate (points per
                  100 possessions), not the BBGM OVR label.
                </InfoTooltip>
              </div>
              <span className="text-xs text-text-tertiary">league-wide</span>
            </CardHeader>
            <TopTable
              rows={topByTrueValue}
              rightLabel="vs OVR"
              rightTooltip="OVR is the BBGM rating label (0-100). Showing it next to true value lets you see when a star is undervalued by the OVR display."
              rightCol={(p) => (
                <span className="text-text-secondary">{p.ovr}</span>
              )}
            />
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <CardTitle>Most underpriced</CardTitle>
                <InfoTooltip>
                  True value per $1M of cap hit. Excludes players making
                  &lt;$1M (minimum contracts would dominate the ratio). Higher
                  = better bargain.
                </InfoTooltip>
              </div>
              <span className="text-xs text-text-tertiary">TV per $1M</span>
            </CardHeader>
            <TopTable
              rows={topUnderpriced}
              rightLabel="TV / $M"
              rightTooltip="True value divided by cap hit in millions. A 25 TV / $5M player rates 5.0; an 80 TV / $40M star rates 2.0."
              rightCol={(p) => p.valuePerMillion.toFixed(1)}
            />
          </Card>
        </div>
      </section>

      {recentImports.length > 1 && (
        <section className="mb-10 space-y-5">
          <SectionHeading overline="Snapshot log" title="Recent imports" />
          <Card>
            <CardBody className="p-0">
              <ul className="divide-y divide-border">
                {recentImports.map((imp) => (
                  <li
                    key={imp.id}
                    className="flex items-center gap-6 px-5 py-3 text-sm hover:bg-surface-2/40"
                  >
                    <span className="w-16 font-mono text-accent">
                      S{imp.season}
                    </span>
                    <span className="text-text-secondary">
                      {fmtDateTime(imp.importedAt)}
                    </span>
                    {imp.sourceFilename && (
                      <span className="ml-auto truncate font-mono text-xs text-text-tertiary">
                        {imp.sourceFilename}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </CardBody>
          </Card>
        </section>
      )}

      <section className="space-y-5">
        <SectionHeading overline="Jump to" title="Workbench" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {QUICK_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="group relative flex flex-col gap-1 rounded-lg border border-border bg-surface px-4 py-5 transition-colors hover:border-border-bright hover:bg-surface-2"
            >
              <span className="text-sm font-semibold text-text-primary group-hover:text-accent">
                {link.label}
              </span>
              <span className="text-xs text-text-secondary">{link.desc}</span>
              <span
                aria-hidden="true"
                className="absolute right-3 top-3 text-text-tertiary group-hover:text-accent"
              >
                →
              </span>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
