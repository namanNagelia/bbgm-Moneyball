import { notFound } from 'next/navigation';
import { getPlayerById, getPlayerTrajectory } from '@/lib/db/queries/player-detail';
import { computeComposites, LEAGUE_AVG_COMPOSITES } from '@/lib/composites';
import { RadarComposites } from '@/components/charts/radar-composites';
import { BarRatings } from '@/components/charts/bar-ratings';
import { LineDevTrajectory } from '@/components/charts/line-dev-trajectory';

export const dynamic = 'force-dynamic';

export default async function PlayerDetailPage({
  params,
}: {
  params: Promise<{ pid: string }>;
}) {
  const { pid } = await params;
  const player = await Promise.resolve(getPlayerById(Number(pid)));
  if (!player) notFound();

  const comp = computeComposites(player.ratings);
  const radarData = (Object.keys(comp) as (keyof typeof comp)[]).map((k) => ({
    label: k,
    player: comp[k],
    leagueAvg: LEAGUE_AVG_COMPOSITES[k],
  }));

  const rawRatingKeys = [
    'hgt', 'stre', 'spd', 'jmp', 'endu',
    'ins', 'dnk', 'ft', 'fg', 'tp',
    'oiq', 'diq', 'drb', 'pss', 'reb',
  ] as const;
  const barData = rawRatingKeys.map((k) => ({
    label: k,
    value: player.ratings[k],
  }));

  const trajectory = getPlayerTrajectory(player.bbgmPid);

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h1 className="text-3xl font-semibold">{player.name}</h1>
        <p className="text-sm text-text-secondary">
          {player.pos} · Age {player.age} ·{' '}
          {player.teamAbbr ?? 'Free agent'}
          {player.contractAmount != null &&
            ` · $${(player.contractAmount / 1e6).toFixed(1)}M/yr through ${player.contractExp}`}
        </p>
        <p className="text-sm">
          <span className="text-text-secondary">OVR </span>
          <span className="font-semibold">{player.ovr}</span>
          {' · '}
          <span className="text-text-secondary">True value </span>
          <span className="font-semibold">
            {player.trueValue != null ? player.trueValue.toFixed(1) : '—'}
          </span>
          {' · '}
          <span className="text-accent">{player.archetype ?? '—'}</span>
        </p>
      </header>

      <section className="grid gap-8 lg:grid-cols-2">
        <div className="rounded-lg border border-border bg-surface p-4">
          <h2 className="mb-3 text-sm font-medium text-text-secondary">
            Composites vs league average
          </h2>
          <RadarComposites data={radarData} playerName={player.name} />
        </div>
        <div className="rounded-lg border border-border bg-surface p-4">
          <h2 className="mb-3 text-sm font-medium text-text-secondary">
            Raw ratings
          </h2>
          <BarRatings data={barData} max={100} />
        </div>
      </section>

      {trajectory.length > 1 && (
        <section className="rounded-lg border border-border bg-surface p-4">
          <h2 className="mb-3 text-sm font-medium text-text-secondary">
            Development
          </h2>
          <LineDevTrajectory data={trajectory} />
        </section>
      )}

      {player.stats.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-medium text-text-secondary">
            Recent stats
          </h2>
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-surface text-left text-text-secondary">
                  <th className="px-3 py-2 font-medium">Season</th>
                  <th className="px-3 py-2 font-medium">Team</th>
                  <th className="px-3 py-2 font-medium text-right">GP</th>
                  <th className="px-3 py-2 font-medium text-right">MIN</th>
                  <th className="px-3 py-2 font-medium text-right">PTS</th>
                  <th className="px-3 py-2 font-medium text-right">REB</th>
                  <th className="px-3 py-2 font-medium text-right">AST</th>
                  <th className="px-3 py-2 font-medium text-right">STL</th>
                  <th className="px-3 py-2 font-medium text-right">BLK</th>
                  <th className="px-3 py-2 font-medium text-right">TOV</th>
                  <th className="px-3 py-2 font-medium text-right">FG%</th>
                  <th className="px-3 py-2 font-medium text-right">3P%</th>
                  <th className="px-3 py-2 font-medium text-right">FT%</th>
                  <th className="px-3 py-2 font-medium text-right">PER</th>
                </tr>
              </thead>
              <tbody>
                {player.stats.map((s) => (
                  <tr
                    key={`${s.season}-${s.teamAbbr}`}
                    className="border-b border-border last:border-0 hover:bg-surface/60"
                  >
                    <td className="px-3 py-2">{s.season}</td>
                    <td className="px-3 py-2 text-text-secondary">{s.teamAbbr}</td>
                    <td className="px-3 py-2 text-right">{s.gp}</td>
                    <td className="px-3 py-2 text-right">{s.min.toFixed(1)}</td>
                    <td className="px-3 py-2 text-right font-medium">{s.pts.toFixed(1)}</td>
                    <td className="px-3 py-2 text-right">{s.reb.toFixed(1)}</td>
                    <td className="px-3 py-2 text-right">{s.ast.toFixed(1)}</td>
                    <td className="px-3 py-2 text-right">{s.stl.toFixed(1)}</td>
                    <td className="px-3 py-2 text-right">{s.blk.toFixed(1)}</td>
                    <td className="px-3 py-2 text-right">{s.tov.toFixed(1)}</td>
                    <td className="px-3 py-2 text-right">
                      {s.fga > 0 ? ((s.fgm / s.fga) * 100).toFixed(1) : '—'}%
                    </td>
                    <td className="px-3 py-2 text-right">
                      {s.tpa > 0 ? ((s.tpm / s.tpa) * 100).toFixed(1) : '—'}%
                    </td>
                    <td className="px-3 py-2 text-right">
                      {s.fta > 0 ? ((s.ftm / s.fta) * 100).toFixed(1) : '—'}%
                    </td>
                    <td className="px-3 py-2 text-right">{s.per.toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
