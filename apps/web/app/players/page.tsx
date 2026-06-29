import { getLatestSnapshotId, getPlayersForSnapshot } from '@/lib/db/queries/players';
import { PlayersTable } from './players-table';
import { PageHeading, EmptyState } from '@/components/ui';

export const dynamic = 'force-dynamic';

export default function PlayersPage() {
  const sid = getLatestSnapshotId();
  if (sid == null) {
    return (
      <>
        <PageHeading overline="Roster" title="Players" />
        <EmptyState
          title="No snapshot loaded"
          description="Import a BBGM export to populate the player database."
          cta={{ href: '/import', label: 'Import league export' }}
        />
      </>
    );
  }
  const rows = getPlayersForSnapshot(sid);
  return (
    <>
      <PageHeading
        overline="Roster"
        title="Players"
        subtitle={`${rows.length} players in the latest snapshot. Sort by true value to find the real talent.`}
      />
      <PlayersTable rows={rows} />
    </>
  );
}
