import Link from 'next/link';
import { getDashboardData, type PlayerSnippet } from '@/lib/db/queries/dashboard';

export const dynamic = 'force-dynamic';

function fmt(d: string) {
  return new Date(d).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function MispricingTable({
  rows,
  label,
  positive,
}: {
  rows: PlayerSnippet[];
  label: string;
  positive: boolean;
}) {
  return (
    <div className="rounded border border-border bg-surface p-4">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-text-secondary">
        {label}
      </h2>
      {rows.length === 0 ? (
        <p className="text-sm text-text-secondary">No data.</p>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-text-secondary">
              <th className="pb-2 pr-3 font-medium">Name</th>
              <th className="pb-2 pr-3 font-medium">Pos</th>
              <th className="pb-2 pr-3 font-medium">Age</th>
              <th className="pb-2 pr-3 font-medium">OVR</th>
              <th className="pb-2 pr-3 font-medium">True Val</th>
              <th className="pb-2 font-medium">{positive ? '+Δ' : '−Δ'}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr
                key={p.id}
                className="border-b border-border/50 last:border-0 hover:bg-background/60"
              >
                <td className="py-1.5 pr-3">
                  <Link
                    href={`/players/${p.id}`}
                    className="text-accent hover:underline"
                  >
                    {p.name}
                  </Link>
                </td>
                <td className="py-1.5 pr-3 text-text-secondary">{p.pos}</td>
                <td className="py-1.5 pr-3 text-text-secondary">{p.age}</td>
                <td className="py-1.5 pr-3">{p.ovr}</td>
                <td className="py-1.5 pr-3">{p.trueValue.toFixed(1)}</td>
                <td
                  className={`py-1.5 font-semibold tabular-nums ${
                    positive ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  {positive ? '+' : '−'}
                  {Math.abs(p.delta).toFixed(1)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

const quickLinks = [
  { href: '/import', label: 'Import', desc: 'Load a league export' },
  { href: '/players', label: 'Players', desc: 'Full roster analytics' },
  { href: '/draft', label: 'Draft', desc: 'Prospect projections' },
  { href: '/free-agents', label: 'Free Agents', desc: 'Available talent' },
  { href: '/lineups', label: 'Lineups', desc: 'Lineup optimizer' },
];

export default function DashboardPage() {
  const data = getDashboardData();

  if (!data.latestSnapshot) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold">BBGM Moneyball</h1>
        <p className="text-text-secondary">No data imported yet.</p>
        <Link
          href="/import"
          className="inline-block rounded border border-accent px-4 py-2 text-accent hover:bg-surface"
        >
          Import a league export →
        </Link>
      </div>
    );
  }

  const { latestSnapshot, topMispricings, recentImports } = data;

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">BBGM Moneyball</h1>
        <p className="mt-1 text-sm text-text-secondary">
          Sim-aware analytics for your BBGM league
        </p>
      </header>

      <section>
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-text-secondary">
          Latest Snapshot
        </h2>
        <div className="rounded border border-border bg-surface p-5">
          <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
            <div>
              <p className="text-xs text-text-secondary">Season</p>
              <p className="text-xl font-semibold">{latestSnapshot.season}</p>
            </div>
            <div>
              <p className="text-xs text-text-secondary">Imported</p>
              <p className="text-sm">{fmt(latestSnapshot.importedAt)}</p>
            </div>
            <div>
              <p className="text-xs text-text-secondary">Players</p>
              <p className="text-xl font-semibold">{latestSnapshot.playerCount}</p>
            </div>
            <div>
              <p className="text-xs text-text-secondary">Teams</p>
              <p className="text-xl font-semibold">{latestSnapshot.teamCount}</p>
            </div>
            <div className="ml-auto">
              <Link
                href="/players"
                className="rounded border border-accent px-4 py-1.5 text-sm text-accent hover:bg-background"
              >
                View all players →
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-text-secondary">
          Biggest Mispricings by OVR
        </h2>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <MispricingTable
            rows={topMispricings.positive}
            label="Most Underrated (True Val > OVR)"
            positive={true}
          />
          <MispricingTable
            rows={topMispricings.negative}
            label="Most Overrated (True Val < OVR)"
            positive={false}
          />
        </div>
      </section>

      {recentImports.length > 1 && (
        <section>
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-text-secondary">
            Recent Imports
          </h2>
          <div className="rounded border border-border bg-surface p-4">
            <ul className="divide-y divide-border/50">
              {recentImports.map((imp) => (
                <li key={imp.id} className="flex items-center gap-4 py-2 text-sm">
                  <span className="w-16 font-semibold">S{imp.season}</span>
                  <span className="text-text-secondary">{fmt(imp.importedAt)}</span>
                  {imp.sourceFilename && (
                    <span className="truncate text-xs text-text-secondary">
                      {imp.sourceFilename}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section>
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-text-secondary">
          Quick Links
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {quickLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="flex flex-col gap-1 rounded border border-border bg-surface p-4 hover:border-accent hover:bg-background transition-colors"
            >
              <span className="font-semibold text-text-primary">{link.label}</span>
              <span className="text-xs text-text-secondary">{link.desc}</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
