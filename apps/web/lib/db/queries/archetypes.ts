import { getDb } from '../client';
import {
  players,
  playerRatings,
  playerValue,
  playerArchetype,
  teams,
} from '../../ingest/schema';
import { and, eq, gte, sql } from 'drizzle-orm';

export interface ArchetypeSummary {
  name: string;
  count: number;
  avgRatings: Record<string, number>;
  topPlayers: { id: number; name: string; trueValue: number | null; teamAbbr: string | null }[];
}

const RATING_KEYS = [
  'hgt', 'stre', 'spd', 'jmp', 'endu',
  'ins', 'dnk', 'ft', 'fg', 'tp',
  'oiq', 'diq', 'drb', 'pss', 'reb',
] as const;

export function getArchetypeSummaries(snapshotId: number): ArchetypeSummary[] {
  const db = getDb();

  const rows = db
    .select({
      id: players.id,
      name: players.name,
      archetype: playerArchetype.primary,
      trueValue: playerValue.trueValue,
      teamAbbr: teams.abbrev,
      hgt: playerRatings.hgt,
      stre: playerRatings.stre,
      spd: playerRatings.spd,
      jmp: playerRatings.jmp,
      endu: playerRatings.endu,
      ins: playerRatings.ins,
      dnk: playerRatings.dnk,
      ft: playerRatings.ft,
      fg: playerRatings.fg,
      tp: playerRatings.tp,
      oiq: playerRatings.oiq,
      diq: playerRatings.diq,
      drb: playerRatings.drb,
      pss: playerRatings.pss,
      reb: playerRatings.reb,
    })
    .from(players)
    .innerJoin(playerArchetype, eq(playerArchetype.playerId, players.id))
    .leftJoin(playerRatings, eq(playerRatings.playerId, players.id))
    .leftJoin(playerValue, eq(playerValue.playerId, players.id))
    .leftJoin(
      teams,
      sql`${teams.snapshotId} = ${players.snapshotId} AND ${teams.bbgmTid} = ${players.tid}`
    )
    .where(and(eq(players.snapshotId, snapshotId), gte(players.tid, 0)))
    .all();

  const groupMap = new Map<string, typeof rows>();
  for (const row of rows) {
    const key = row.archetype;
    if (!groupMap.has(key)) groupMap.set(key, []);
    groupMap.get(key)!.push(row);
  }

  const summaries: ArchetypeSummary[] = [];

  for (const [archName, members] of groupMap) {
    const avgRatings: Record<string, number> = {};
    for (const key of RATING_KEYS) {
      const vals = members.map((m) => m[key] ?? 0);
      avgRatings[key] = vals.reduce((a, b) => a + b, 0) / (vals.length || 1);
    }

    const topPlayers = [...members]
      .sort((a, b) => (b.trueValue ?? -Infinity) - (a.trueValue ?? -Infinity))
      .slice(0, 10)
      .map((m) => ({
        id: m.id,
        name: m.name,
        trueValue: m.trueValue ?? null,
        teamAbbr: m.teamAbbr ?? null,
      }));

    summaries.push({
      name: archName,
      count: members.length,
      avgRatings,
      topPlayers,
    });
  }

  summaries.sort((a, b) => a.name.localeCompare(b.name));

  return summaries;
}
