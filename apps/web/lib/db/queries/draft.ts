import { getDb } from '../client';
import {
  players,
  playerRatings,
  playerValue,
  draftProjection,
} from '../../ingest/schema';
import { eq, and, desc, asc, sql } from 'drizzle-orm';

export interface DraftProspect {
  id: number;
  bbgmPid: number;
  name: string;
  pos: string;
  age: number;
  draftYear: number;
  currentOvr: number;
  currentPot: number;
  currentTrueValue: number | null;
  projectedPeakTrueValue: number | null;
  projectedPeakAge: number | null;
  projectedRatings: Record<string, number> | null;
  currentRatings: Record<string, number>;
}

export async function getDraftProspects(
  snapshotId: number,
  draftYear?: number
): Promise<DraftProspect[]> {
  const db = getDb();

  const rows = db
    .select({
      id: players.id,
      bbgmPid: players.bbgmPid,
      name: players.name,
      pos: players.pos,
      age: players.age,
      draftYear: players.draftYear,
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
      projectedTrueValue: draftProjection.projectedTrueValue,
      peakAge: draftProjection.peakAge,
      projectedRatingsJson: draftProjection.projectedRatingsJson,
    })
    .from(players)
    .leftJoin(playerRatings, eq(playerRatings.playerId, players.id))
    .leftJoin(playerValue, eq(playerValue.playerId, players.id))
    .leftJoin(draftProjection, eq(draftProjection.playerId, players.id))
    .where(
      draftYear != null
        ? and(
            eq(players.snapshotId, snapshotId),
            sql`${players.tid} = -2`,
            eq(players.draftYear, draftYear)
          )
        : and(
            eq(players.snapshotId, snapshotId),
            sql`${players.tid} = -2`
          )
    )
    .orderBy(desc(draftProjection.projectedTrueValue))
    .all();

  return rows.map((r) => ({
    id: r.id,
    bbgmPid: r.bbgmPid,
    name: r.name,
    pos: r.pos,
    age: r.age,
    draftYear: r.draftYear,
    currentOvr: r.ovr ?? 0,
    currentPot: r.pot ?? 0,
    currentTrueValue: r.trueValue ?? null,
    projectedPeakTrueValue: r.projectedTrueValue ?? null,
    projectedPeakAge: r.peakAge ?? null,
    projectedRatings: r.projectedRatingsJson ?? null,
    currentRatings: {
      hgt: r.hgt ?? 0,
      stre: r.stre ?? 0,
      spd: r.spd ?? 0,
      jmp: r.jmp ?? 0,
      endu: r.endu ?? 0,
      ins: r.ins ?? 0,
      dnk: r.dnk ?? 0,
      ft: r.ft ?? 0,
      fg: r.fg ?? 0,
      tp: r.tp ?? 0,
      oiq: r.oiq ?? 0,
      diq: r.diq ?? 0,
      drb: r.drb ?? 0,
      pss: r.pss ?? 0,
      reb: r.reb ?? 0,
    },
  }));
}

export async function getDraftYears(snapshotId: number): Promise<number[]> {
  const db = getDb();

  const rows = db
    .selectDistinct({ draftYear: players.draftYear })
    .from(players)
    .where(
      and(
        eq(players.snapshotId, snapshotId),
        sql`${players.tid} = -2`
      )
    )
    .orderBy(asc(players.draftYear))
    .all();

  return rows.map((r) => r.draftYear);
}
