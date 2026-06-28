import {
  getAllPlayersForLatestSnapshot,
  getSavedLineups,
  getLatestSnapshotIdForLineups,
} from '@/lib/db/queries/lineups';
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
          subtitle="Build a 5-man lineup and score its synergy."
        />
        <EmptyState
          title="No snapshot loaded"
          description="Import a BBGM league export to build lineups."
          cta={{ href: '/import', label: 'Import league export' }}
        />
      </>
    );
  }

  const [options, saved] = await Promise.all([
    getAllPlayersForLatestSnapshot(),
    getSavedLineups(snapshotId),
  ]);

  return (
    <>
      <PageHeading
        overline="Coaching"
        title="Lineup Builder"
        subtitle="Build a 5-man lineup and score its synergy."
      />
      <LineupBuilder options={options} saved={saved} snapshotId={snapshotId} />
    </>
  );
}
