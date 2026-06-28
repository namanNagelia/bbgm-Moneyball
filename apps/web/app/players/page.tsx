import { getLatestSnapshotId, getPlayersForSnapshot } from '@/lib/db/queries/players';
import { PlayersTable } from './players-table';

export const dynamic = 'force-dynamic';

export default function PlayersPage() {
  const sid = getLatestSnapshotId();
  if (sid == null) {
    return (
      <div className="text-text-secondary">
        No snapshot imported yet.{' '}
        <a href="/import" className="text-accent hover:underline">
          Import one
        </a>
        .
      </div>
    );
  }
  const rows = getPlayersForSnapshot(sid);
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Players</h1>
        <p className="text-sm text-text-secondary">
          Latest snapshot &middot; {rows.length} players
        </p>
      </header>
      <PlayersTable rows={rows} />
    </div>
  );
}
