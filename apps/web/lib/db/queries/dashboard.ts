import { getDb } from '../client';
import {
  snapshots,
  players,
  playerRatings,
  playerValue,
  teams,
} from '../../ingest/schema';
import { and, eq, gte, desc, sql, count } from 'drizzle-orm';

export interface PlayerSnippet {
  id: number;
  bbgmPid: number;
  name: string;
  pos: string;
  age: number;
  teamAbbr: string | null;
  ovr: number;
  trueValue: number;
  contractAmount: number;
  valuePerMillion: number;
}

export interface DashboardData {
  latestSnapshot: {
    id: number;
    season: number;
    importedAt: string;
    playerCount: number;
    teamCount: number;
  } | null;
  topByTrueValue: PlayerSnippet[];
  topUnderpriced: PlayerSnippet[];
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
      topByTrueValue: [],
      topUnderpriced: [],
      recentImports: [],
    };
  }

  const snapshotId = latestSnapshotRow.id;

  const playerCountRow = db
    .select({ cnt: count(players.id) })
    .from(players)
    .where(and(eq(players.snapshotId, snapshotId), gte(players.tid, 0)))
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
      bbgmPid: players.bbgmPid,
      name: players.name,
      pos: players.pos,
      age: players.age,
      teamAbbr: teams.abbrev,
      ovr: playerRatings.ovr,
      trueValue: playerValue.trueValue,
      contractAmount: players.contractAmount,
    })
    .from(players)
    .innerJoin(playerRatings, eq(playerRatings.playerId, players.id))
    .innerJoin(playerValue, eq(playerValue.playerId, players.id))
    .leftJoin(
      teams,
      sql`${teams.snapshotId} = ${players.snapshotId} AND ${teams.bbgmTid} = ${players.tid}`
    )
    .where(and(eq(players.snapshotId, snapshotId), gte(players.tid, 0)))
    .all();

  const snippets: PlayerSnippet[] = playerRows
    .filter((r) => r.trueValue != null)
    .map((r) => {
      const contract = r.contractAmount ?? 0;
      const tv = r.trueValue ?? 0;
      const valuePerMillion = contract > 0 ? tv / (contract / 1_000_000) : 0;
      return {
        id: r.id,
        bbgmPid: r.bbgmPid,
        name: r.name,
        pos: r.pos,
        age: r.age,
        teamAbbr: r.teamAbbr ?? null,
        ovr: r.ovr ?? 0,
        trueValue: tv,
        contractAmount: contract,
        valuePerMillion,
      };
    });

  const topByTrueValue = [...snippets]
    .sort((a, b) => b.trueValue - a.trueValue)
    .slice(0, 10);

  const topUnderpriced = [...snippets]
    .filter((p) => p.contractAmount >= 1_000_000)
    .sort((a, b) => b.valuePerMillion - a.valuePerMillion)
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
    topByTrueValue,
    topUnderpriced,
    recentImports: recentRows.map((r) => ({
      id: r.id,
      season: r.season,
      importedAt: r.importedAt,
      sourceFilename: r.sourceFilename,
    })),
  };
}
