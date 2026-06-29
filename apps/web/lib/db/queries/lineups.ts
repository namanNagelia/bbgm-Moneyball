import { getDb } from '../client';
import {
  snapshots,
  players,
  playerValue,
  playerArchetype,
  teams,
  savedLineups,
} from '../../ingest/schema';
import { and, eq, gte, desc, inArray, sql } from 'drizzle-orm';

export interface PlayerOption {
  id: number;
  bbgmPid: number;
  name: string;
  pos: string;
  trueValue: number | null;
  archetype: string | null;
  teamAbbr: string | null;
}

export async function getAllPlayersForLatestSnapshot(): Promise<PlayerOption[]> {
  const db = getDb();
  const snap = db
    .select({ id: snapshots.id })
    .from(snapshots)
    .orderBy(desc(snapshots.importedAt))
    .limit(1)
    .get();
  if (!snap) return [];

  const rows = db
    .select({
      id: players.id,
      bbgmPid: players.bbgmPid,
      name: players.name,
      pos: players.pos,
      trueValue: playerValue.trueValue,
      archetype: playerArchetype.primary,
      teamAbbr: teams.abbrev,
    })
    .from(players)
    .leftJoin(playerValue, eq(playerValue.playerId, players.id))
    .leftJoin(playerArchetype, eq(playerArchetype.playerId, players.id))
    .leftJoin(
      teams,
      sql`${teams.snapshotId} = ${players.snapshotId} AND ${teams.bbgmTid} = ${players.tid}`
    )
    .where(and(eq(players.snapshotId, snap.id), gte(players.tid, 0)))
    .orderBy(players.name)
    .all();

  return rows as PlayerOption[];
}

export async function saveLineup(input: {
  snapshotId: number;
  teamTid: number | null;
  name: string;
  pgPid: number;
  sgPid: number;
  sfPid: number;
  pfPid: number;
  cPid: number;
  notes: string;
  synergyOff: number;
  synergyDef: number;
  synergyReb: number;
}): Promise<number> {
  const db = getDb();
  const now = new Date().toISOString();
  const result = db
    .insert(savedLineups)
    .values({
      snapshotId: input.snapshotId,
      teamTid: input.teamTid,
      name: input.name,
      pgPid: input.pgPid,
      sgPid: input.sgPid,
      sfPid: input.sfPid,
      pfPid: input.pfPid,
      cPid: input.cPid,
      notes: input.notes || '',
      synergyOff: input.synergyOff,
      synergyDef: input.synergyDef,
      synergyReb: input.synergyReb,
      createdAt: now,
      updatedAt: now,
    })
    .returning({ id: savedLineups.id })
    .get();
  return result!.id;
}

export interface SavedLineupRow {
  id: number;
  name: string;
  notes: string | null;
  synergyOff: number | null;
  synergyDef: number | null;
  synergyReb: number | null;
  players: Array<{ slot: string; id: number; name: string; pos: string }>;
}

export async function getSavedLineups(snapshotId: number): Promise<SavedLineupRow[]> {
  const db = getDb();
  const lineups = db
    .select()
    .from(savedLineups)
    .where(eq(savedLineups.snapshotId, snapshotId))
    .orderBy(desc(savedLineups.createdAt))
    .all();

  if (lineups.length === 0) return [];

  const allPids = new Set<number>();
  for (const l of lineups) {
    allPids.add(l.pgPid);
    allPids.add(l.sgPid);
    allPids.add(l.sfPid);
    allPids.add(l.pfPid);
    allPids.add(l.cPid);
  }

  const playerRows = db
    .select({ id: players.id, name: players.name, pos: players.pos })
    .from(players)
    .where(inArray(players.id, [...allPids]))
    .all();

  const playerMap = new Map(playerRows.map((p) => [p.id, { name: p.name, pos: p.pos }]));

  function resolvePlayer(slot: string, pid: number, fallbackPos: string) {
    const p = playerMap.get(pid);
    return { slot, id: pid, name: p?.name ?? '?', pos: p?.pos ?? fallbackPos };
  }

  return lineups.map((l) => ({
    id: l.id,
    name: l.name,
    notes: l.notes ?? null,
    synergyOff: l.synergyOff ?? null,
    synergyDef: l.synergyDef ?? null,
    synergyReb: l.synergyReb ?? null,
    players: [
      resolvePlayer('PG', l.pgPid, 'PG'),
      resolvePlayer('SG', l.sgPid, 'SG'),
      resolvePlayer('SF', l.sfPid, 'SF'),
      resolvePlayer('PF', l.pfPid, 'PF'),
      resolvePlayer('C',  l.cPid,  'C'),
    ],
  }));
}

export function getLatestSnapshotIdForLineups(): number | null {
  const db = getDb();
  const row = db
    .select({ id: snapshots.id })
    .from(snapshots)
    .orderBy(desc(snapshots.importedAt))
    .limit(1)
    .get();
  return row?.id ?? null;
}

export function getUserTidForSnapshot(snapshotId: number): number | null {
  const db = getDb();
  const row = db
    .select({ rawMeta: snapshots.rawMeta })
    .from(snapshots)
    .where(eq(snapshots.id, snapshotId))
    .get();
  if (!row?.rawMeta) return null;
  const raw = row.rawMeta as Record<string, unknown>;
  const tid = raw.userTid;
  return typeof tid === 'number' ? tid : null;
}
