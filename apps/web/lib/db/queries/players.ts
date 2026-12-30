import { getDb } from '../client';
import {
  snapshots,
  players,
  playerRatings,
  playerValue,
  playerArchetype,
  draftProjection,
  teams,
} from '../../ingest/schema';
import { and, eq, gte, desc, sql } from 'drizzle-orm';

export interface PlayerRow {
  id: number;
  bbgmPid: number;
  name: string;
  pos: string;
  age: number;
  tid: number;
  teamAbbr: string | null;
  ovr: number;
  trueValue: number | null;
  archetype: string | null;
  delta: number | null;
  contractAmount: number | null;
  contractExp: number | null;
  peakTrueValue: number | null;
  peakAge: number | null;
}

export function getLatestSnapshotId(): number | null {
  const db = getDb();
  const row = db
    .select({ id: snapshots.id })
    .from(snapshots)
    .orderBy(desc(snapshots.importedAt))
    .limit(1)
    .get();
  return row?.id ?? null;
}

export function getPlayersForSnapshot(snapshotId: number): PlayerRow[] {
  const db = getDb();
  const rows = db
    .select({
      id: players.id,
      bbgmPid: players.bbgmPid,
      name: players.name,
      pos: players.pos,
      age: players.age,
      tid: players.tid,
      teamAbbr: teams.abbrev,
      ovr: playerRatings.ovr,
      trueValue: playerValue.trueValue,
      archetype: playerArchetype.primary,
      contractAmount: players.contractAmount,
      contractExp: players.contractExp,
      peakTrueValue: draftProjection.projectedTrueValue,
      peakAge: draftProjection.peakAge,
    })
    .from(players)
    .leftJoin(playerRatings, eq(playerRatings.playerId, players.id))
    .leftJoin(playerValue, eq(playerValue.playerId, players.id))
    .leftJoin(playerArchetype, eq(playerArchetype.playerId, players.id))
    .leftJoin(draftProjection, eq(draftProjection.playerId, players.id))
    .leftJoin(
      teams,
      sql`${teams.snapshotId} = ${players.snapshotId} AND ${teams.bbgmTid} = ${players.tid}`
    )
    .where(and(eq(players.snapshotId, snapshotId), gte(players.tid, 0)))
    .all();

  return rows.map((r) => ({
    ...r,
    ovr: r.ovr ?? 0,
    delta: r.trueValue != null && r.ovr != null ? r.trueValue - r.ovr : null,
  })) as PlayerRow[];
}
