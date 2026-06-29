import {
  getAllPlayersForLatestSnapshot,
  getSavedLineups,
  getLatestSnapshotIdForLineups,
  getUserTidForSnapshot,
} from '@/lib/db/queries/lineups';
import { getTeamsForLatestSnapshot } from '@/lib/db/queries/teams';
import { LineupBuilder } from './lineup-builder';
import { PageHeading, EmptyState } from '@/components/ui';

export const dynamic = 'force-dynamic';

export default async function LineupsPage() {
  const snapshotId = getLatestSnapshotIdForLineups();

  if (snapshotId == null) {
    return (
      <>
        <PageHeading
          overline="Coaching"
          title="Lineup Builder"
          subtitle="Pick your team, then build a lineup or auto-generate the best one."
        />
        <EmptyState
          title="No snapshot loaded"
          description="Import a BBGM league export to build lineups."
          cta={{ href: '/import', label: 'Import league export' }}
        />
      </>
    );
  }

  const [options, saved, teams] = await Promise.all([
    getAllPlayersForLatestSnapshot(),
    getSavedLineups(snapshotId),
    Promise.resolve(getTeamsForLatestSnapshot()),
  ]);
  const userTid = getUserTidForSnapshot(snapshotId);

  return (
    <>
      <PageHeading
        overline="Coaching"
        title="Lineup Builder"
        subtitle="Pick your team, then build a 5-man lineup manually or auto-generate the best one by true value."
      />
      <LineupBuilder
        options={options}
        saved={saved}
        snapshotId={snapshotId}
        teams={teams.map((t) => ({
          tid: t.tid,
          abbrev: t.abbrev,
          name: t.name,
          region: t.region,
        }))}
        userTid={userTid}
      />
    </>
  );
}
