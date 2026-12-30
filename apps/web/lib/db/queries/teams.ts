import { getDb } from '../client';
import {
  snapshots,
  players,
  playerRatings,
  playerValue,
  playerArchetype,
  playerNotes,
  draftProjection,
  teams,
} from '../../ingest/schema';
import { eq, desc, sql } from 'drizzle-orm';
import type { PlayerRow } from './players';

export type { PlayerRow };

export interface TeamSummary {
  tid: number;
  abbrev: string;
  name: string;
  region: string;
  ovrSum: number;
  trueValueSum: number;
  delta: number;
  rosterSize: number;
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

export function getTeamsForLatestSnapshot(): TeamSummary[] {
  const snapshotId = getLatestSnapshotId();
  if (snapshotId == null) return [];

  const db = getDb();

  const rows = db
    .select({
      tid: teams.bbgmTid,
      abbrev: teams.abbrev,
      name: teams.name,
      region: teams.region,
      ovrSum: sql<number>`coalesce(sum(${playerRatings.ovr}), 0)`,
      trueValueSum: sql<number>`coalesce(sum(${playerValue.trueValue}), 0)`,
      rosterSize: sql<number>`count(${players.id})`,
    })
    .from(teams)
    .leftJoin(
      players,
      sql`${players.snapshotId} = ${teams.snapshotId} AND ${players.tid} = ${teams.bbgmTid}`
    )
    .leftJoin(playerRatings, eq(playerRatings.playerId, players.id))
    .leftJoin(playerValue, eq(playerValue.playerId, players.id))
    .where(eq(teams.snapshotId, snapshotId))
    .groupBy(teams.bbgmTid)
    .all();

  return rows.map((r) => ({
    ...r,
    ovrSum: Number(r.ovrSum),
    trueValueSum: Number(r.trueValueSum),
    delta: Number(r.trueValueSum) - Number(r.ovrSum),
    rosterSize: Number(r.rosterSize),
  }));
}

export function getTeamDetail(
  snapshotId: number,
  tid: number
): {
  team: {
    tid: number;
    abbrev: string;
    name: string;
    region: string;
    capUsed: number;
    capMax: number;
  };
  roster: PlayerRow[];
  archetypeBreakdown: { archetype: string; count: number }[];
} | null {
  const db = getDb();

  const teamRow = db
    .select({
      tid: teams.bbgmTid,
      abbrev: teams.abbrev,
      name: teams.name,
      region: teams.region,
      capUsed: teams.capUsed,
      capMax: teams.capMax,
    })
    .from(teams)
    .where(
      sql`${teams.snapshotId} = ${snapshotId} AND ${teams.bbgmTid} = ${tid}`
    )
    .get();

  if (!teamRow) return null;

  const rosterRows = db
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
      notes: playerNotes.body,
    })
    .from(players)
    .leftJoin(playerRatings, eq(playerRatings.playerId, players.id))
    .leftJoin(playerValue, eq(playerValue.playerId, players.id))
    .leftJoin(playerArchetype, eq(playerArchetype.playerId, players.id))
    .leftJoin(draftProjection, eq(draftProjection.playerId, players.id))
    .leftJoin(playerNotes, eq(playerNotes.playerId, players.id))
    .leftJoin(
      teams,
      sql`${teams.snapshotId} = ${players.snapshotId} AND ${teams.bbgmTid} = ${players.tid}`
    )
    .where(
      sql`${players.snapshotId} = ${snapshotId} AND ${players.tid} = ${tid}`
    )
    .orderBy(desc(playerValue.trueValue))
    .all();

  const roster: PlayerRow[] = rosterRows.map((r) => ({
    id: r.id,
    bbgmPid: r.bbgmPid,
    name: r.name,
    pos: r.pos,
    age: r.age,
    tid: r.tid,
    teamAbbr: r.teamAbbr ?? null,
    ovr: r.ovr ?? 0,
    trueValue: r.trueValue ?? null,
    archetype: r.archetype ?? null,
    delta: r.trueValue != null && r.ovr != null ? r.trueValue - (r.ovr ?? 0) : null,
    contractAmount: r.contractAmount ?? null,
    contractExp: r.contractExp ?? null,
    peakTrueValue: r.peakTrueValue ?? null,
    peakAge: r.peakAge ?? null,
  }));

  const archetypeMap = new Map<string, number>();
  for (const p of roster) {
    if (p.archetype) {
      archetypeMap.set(p.archetype, (archetypeMap.get(p.archetype) ?? 0) + 1);
    }
  }
  const archetypeBreakdown = Array.from(archetypeMap.entries())
    .map(([archetype, count]) => ({ archetype, count }))
    .sort((a, b) => b.count - a.count);

  return { team: teamRow, roster, archetypeBreakdown };
}
