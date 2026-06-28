import { getDb } from '../client';
import {
  snapshots,
  players,
  playerRatings,
  playerValue,
  teams,
} from '../../ingest/schema';
import { eq, desc, asc, sql, count } from 'drizzle-orm';

export interface PlayerSnippet {
  id: number;
  name: string;
  pos: string;
  age: number;
  teamAbbr: string | null;
  ovr: number;
  trueValue: number;
  delta: number;
}

export interface DashboardData {
  latestSnapshot: {
    id: number;
    season: number;
    importedAt: string;
    playerCount: number;
    teamCount: number;
  } | null;
  topMispricings: { positive: PlayerSnippet[]; negative: PlayerSnippet[] };
  recentImports: {
    id: number;
    season: number;
    importedAt: string;
    sourceFilename: string | null;
  }[];
}

export function getDashboardData(): DashboardData {
  const db = getDb();

  const latestSnapshotRow = db
    .select({
      id: snapshots.id,
      season: snapshots.season,
      importedAt: snapshots.importedAt,
      sourceFilename: snapshots.sourceFilename,
    })
    .from(snapshots)
    .orderBy(desc(snapshots.importedAt))
    .limit(1)
    .get();

  if (!latestSnapshotRow) {
    return {
      latestSnapshot: null,
      topMispricings: { positive: [], negative: [] },
      recentImports: [],
    };
  }

  const snapshotId = latestSnapshotRow.id;

  const playerCountRow = db
    .select({ cnt: count(players.id) })
    .from(players)
    .where(eq(players.snapshotId, snapshotId))
    .get();

  const teamCountRow = db
    .select({ cnt: count(teams.id) })
    .from(teams)
    .where(eq(teams.snapshotId, snapshotId))
    .get();

  const playerCount = playerCountRow?.cnt ?? 0;
  const teamCount = teamCountRow?.cnt ?? 0;

  const playerRows = db
    .select({
      id: players.id,
      name: players.name,
      pos: players.pos,
      age: players.age,
      teamAbbr: teams.abbrev,
      ovr: playerRatings.ovr,
      trueValue: playerValue.trueValue,
    })
    .from(players)
    .innerJoin(playerRatings, eq(playerRatings.playerId, players.id))
    .innerJoin(playerValue, eq(playerValue.playerId, players.id))
    .leftJoin(
      teams,
      sql`${teams.snapshotId} = ${players.snapshotId} AND ${teams.bbgmTid} = ${players.tid}`
    )
    .where(eq(players.snapshotId, snapshotId))
    .all();

  const withDelta = playerRows
    .map((r) => ({
      id: r.id,
      name: r.name,
      pos: r.pos,
      age: r.age,
      teamAbbr: r.teamAbbr ?? null,
      ovr: r.ovr ?? 0,
      trueValue: r.trueValue ?? 0,
      delta: (r.trueValue ?? 0) - (r.ovr ?? 0),
    }))
    .filter((r) => r.trueValue != null);

  const positive = [...withDelta]
    .sort((a, b) => b.delta - a.delta)
    .slice(0, 10);

  const negative = [...withDelta]
    .sort((a, b) => a.delta - b.delta)
    .slice(0, 10);

  const recentRows = db
    .select({
      id: snapshots.id,
      season: snapshots.season,
      importedAt: snapshots.importedAt,
      sourceFilename: snapshots.sourceFilename,
    })
    .from(snapshots)
    .orderBy(desc(snapshots.importedAt))
    .limit(10)
    .all();

  return {
    latestSnapshot: {
      id: snapshotId,
      season: latestSnapshotRow.season,
      importedAt: latestSnapshotRow.importedAt,
      playerCount,
      teamCount,
    },
    topMispricings: { positive, negative },
    recentImports: recentRows.map((r) => ({
      id: r.id,
      season: r.season,
      importedAt: r.importedAt,
      sourceFilename: r.sourceFilename,
    })),
  };
}
