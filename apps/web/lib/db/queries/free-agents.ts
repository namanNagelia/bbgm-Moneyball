import { getDb } from '../client';
import {
  players,
  playerRatings,
  playerValue,
  playerArchetype,
} from '../../ingest/schema';
import { eq, and, desc } from 'drizzle-orm';

export interface FreeAgent {
  id: number;
  name: string;
  pos: string;
  age: number;
  ovr: number;
  trueValue: number | null;
  archetype: string | null;
  capHold: number | null;
  contractExp: number | null;
}

export async function getFreeAgents(snapshotId: number): Promise<FreeAgent[]> {
  const db = getDb();
  const rows = db
    .select({
      id: players.id,
      name: players.name,
      pos: players.pos,
      age: players.age,
      ovr: playerRatings.ovr,
      trueValue: playerValue.trueValue,
      archetype: playerArchetype.primary,
      capHold: players.contractAmount,
      contractExp: players.contractExp,
    })
    .from(players)
    .leftJoin(playerRatings, eq(playerRatings.playerId, players.id))
    .leftJoin(playerValue, eq(playerValue.playerId, players.id))
    .leftJoin(playerArchetype, eq(playerArchetype.playerId, players.id))
    .where(and(eq(players.snapshotId, snapshotId), eq(players.tid, -1)))
    .orderBy(desc(playerValue.trueValue))
    .all();

  return rows.map((r) => ({
    ...r,
    ovr: r.ovr ?? 0,
    trueValue: r.trueValue ?? null,
  })) as FreeAgent[];
}
