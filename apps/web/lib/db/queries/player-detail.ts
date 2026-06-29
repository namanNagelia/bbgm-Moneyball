import { getDb } from '../client';
import {
  snapshots,
  players,
  playerRatings,
  playerValue,
  playerArchetype,
  playerStats,
  teams,
} from '../../ingest/schema';
import { and, eq, desc, sql } from 'drizzle-orm';
import type { RawRatings } from '../../composites';

export interface PlayerDetail {
  id: number;
  bbgmPid: number;
  name: string;
  pos: string;
  age: number;
  tid: number;
  teamAbbr: string | null;
  ovr: number;
  pot: number;
  trueValue: number | null;
  archetype: string | null;
  contractAmount: number | null;
  contractExp: number | null;
  ratings: RawRatings;
  stats: StatRow[];
}

export interface StatRow {
  season: number;
  teamAbbr: string;
  gp: number;
  gs: number;
  min: number;
  pts: number;
  ast: number;
  reb: number;
  stl: number;
  blk: number;
  tov: number;
  fgm: number;
  fga: number;
  tpm: number;
  tpa: number;
  ftm: number;
  fta: number;
  per: number;
}

export interface TrajectoryPoint {
  season: number;
  ovr: number;
  trueValue?: number;
}

export function resolveLatestPlayerIdByBbgmPid(bbgmPid: number): number | null {
  const db = getDb();
  const latest = db
    .select({ id: snapshots.id })
    .from(snapshots)
    .orderBy(desc(snapshots.importedAt))
    .limit(1)
    .get();
  if (!latest) return null;
  const row = db
    .select({ id: players.id })
    .from(players)
    .where(
      and(
        eq(players.snapshotId, latest.id),
        eq(players.bbgmPid, bbgmPid),
      ),
    )
    .get();
  return row?.id ?? null;
}

export function getPlayerById(playerId: number): PlayerDetail | null {
  const db = getDb();

  const row = db
    .select({
      id: players.id,
      bbgmPid: players.bbgmPid,
      name: players.name,
      pos: players.pos,
      age: players.age,
      tid: players.tid,
      teamAbbr: teams.abbrev,
      contractAmount: players.contractAmount,
      contractExp: players.contractExp,
      ovr: playerRatings.ovr,
      pot: playerRatings.pot,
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
      trueValue: playerValue.trueValue,
      archetype: playerArchetype.primary,
    })
    .from(players)
    .leftJoin(playerRatings, eq(playerRatings.playerId, players.id))
    .leftJoin(playerValue, eq(playerValue.playerId, players.id))
    .leftJoin(playerArchetype, eq(playerArchetype.playerId, players.id))
    .leftJoin(
      teams,
      sql`${teams.snapshotId} = ${players.snapshotId} AND ${teams.bbgmTid} = ${players.tid}`
    )
    .where(eq(players.id, playerId))
    .get();

  if (!row) return null;

  const stats = db
    .select({
      season: playerStats.season,
      teamAbbr: playerStats.teamAbbr,
      gp: playerStats.gp,
      gs: playerStats.gs,
      min: playerStats.min,
      pts: playerStats.pts,
      ast: playerStats.ast,
      reb: playerStats.drb,
      stl: playerStats.stl,
      blk: playerStats.blk,
      tov: playerStats.tov,
      fgm: playerStats.fgm,
      fga: playerStats.fga,
      tpm: playerStats.tpm,
      tpa: playerStats.tpa,
      ftm: playerStats.ftm,
      fta: playerStats.fta,
      per: playerStats.per,
    })
    .from(playerStats)
    .where(eq(playerStats.playerId, playerId))
    .orderBy(desc(playerStats.season))
    .all();

  return {
    id: row.id,
    bbgmPid: row.bbgmPid,
    name: row.name,
    pos: row.pos,
    age: row.age,
    tid: row.tid,
    teamAbbr: row.teamAbbr ?? null,
    contractAmount: row.contractAmount ?? null,
    contractExp: row.contractExp ?? null,
    ovr: row.ovr ?? 0,
    pot: row.pot ?? 0,
    trueValue: row.trueValue ?? null,
    archetype: row.archetype ?? null,
    ratings: {
      hgt: row.hgt ?? 50,
      stre: row.stre ?? 50,
      spd: row.spd ?? 50,
      jmp: row.jmp ?? 50,
      endu: row.endu ?? 50,
      ins: row.ins ?? 50,
      dnk: row.dnk ?? 50,
      ft: row.ft ?? 50,
      fg: row.fg ?? 50,
      tp: row.tp ?? 50,
      oiq: row.oiq ?? 50,
      diq: row.diq ?? 50,
      drb: row.drb ?? 50,
      pss: row.pss ?? 50,
      reb: row.reb ?? 50,
    },
    stats: stats as StatRow[],
  };
}

export function getPlayerTrajectory(bbgmPid: number): TrajectoryPoint[] {
  const db = getDb();

  const rows = db
    .select({
      season: snapshots.season,
      ovr: playerRatings.ovr,
      trueValue: playerValue.trueValue,
    })
    .from(players)
    .innerJoin(snapshots, eq(snapshots.id, players.snapshotId))
    .leftJoin(playerRatings, eq(playerRatings.playerId, players.id))
    .leftJoin(playerValue, eq(playerValue.playerId, players.id))
    .where(eq(players.bbgmPid, bbgmPid))
    .orderBy(snapshots.season)
    .all();

  return rows.map((r) => ({
    season: r.season,
    ovr: r.ovr ?? 0,
    trueValue: r.trueValue ?? undefined,
  }));
}
