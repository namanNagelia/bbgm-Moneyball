import { eq } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import type * as schema from "../ingest/schema";
import {
  snapshots,
  teams,
  players,
  playerRatings,
  playerStats,
  draftPicks,
  playerValue,
  playerArchetype,
  draftProjection,
  savedLineups,
  playerNotes,
} from "../ingest/schema";
import type { BBGMExport, PlayerExport, PlayerRatings } from "./types";
import { unwrapGameAttribute } from "./types";

export interface SnapshotSummary {
  snapshotId: number;
  season: number;
  counts: {
    teams: number;
    players: number;
    activePlayers: number;
    freeAgents: number;
    draftProspects: number;
    draftPicks: number;
  };
}

const DEFAULT_SALARY_CAP = 100_000_000;

const INSERT_CHUNK_SIZE = 500;

function intOr(v: number | undefined | null, fallback: number): number {
  if (v == null || Number.isNaN(v)) return fallback;
  return Math.round(v);
}

function chunkedInsert<T>(
  insertFn: (rows: T[]) => void,
  values: T[],
): void {
  for (let i = 0; i < values.length; i += INSERT_CHUNK_SIZE) {
    const chunk = values.slice(i, i + INSERT_CHUNK_SIZE);
    if (chunk.length > 0) insertFn(chunk);
  }
}

function latestRatings(p: PlayerExport): PlayerRatings {
  return [...p.ratings].sort((a, b) => b.season - a.season)[0];
}

function resolvePos(p: PlayerExport, latest: PlayerRatings): string {
  return (p.pos ?? latest.pos ?? "?").trim() || "?";
}

function resolveName(p: PlayerExport): string {
  const first = (p.firstName ?? "").trim();
  const last = (p.lastName ?? "").trim();
  const joined = [first, last].filter(Boolean).join(" ");
  return joined || `Player ${p.pid}`;
}

export function writeSnapshot(
  db: BetterSQLite3Database<typeof schema>,
  parsed: BBGMExport,
  options?: { sourceFilename?: string }
): SnapshotSummary {
  const { gameAttributes } = parsed;
  const currentSeason =
    unwrapGameAttribute<number>(gameAttributes.season) ??
    new Date().getFullYear();
  const salaryCap =
    unwrapGameAttribute<number>(gameAttributes.salaryCap) ?? DEFAULT_SALARY_CAP;
  const phase = unwrapGameAttribute<number>(gameAttributes.phase) ?? 0;
  const minContract = unwrapGameAttribute<number>(gameAttributes.minContract);
  const maxContract = unwrapGameAttribute<number>(gameAttributes.maxContract);
  const numTeams = unwrapGameAttribute<number>(gameAttributes.numTeams);

  const capUsedByTid = new Map<number, number>();
  for (const p of parsed.players) {
    if (p.tid >= 0) {
      const amt = p.contract?.amount ?? 0;
      capUsedByTid.set(p.tid, (capUsedByTid.get(p.tid) ?? 0) + amt);
    }
  }

  const abbrevByTid = new Map<number, string>();
  for (const t of parsed.teams) {
    abbrevByTid.set(t.tid, t.abbrev ?? `T${t.tid}`);
  }

  const activePlayers = parsed.players.filter((p) => p.tid >= 0).length;
  const freeAgents = parsed.players.filter((p) => p.tid === -1).length;
  const draftProspects = parsed.players.filter((p) => p.tid === -2).length;

  const result = db.transaction((tx) => {
    tx.delete(playerValue).run();
    tx.delete(playerArchetype).run();
    tx.delete(draftProjection).run();
    tx.delete(playerNotes).run();
    tx.delete(playerStats).run();
    tx.delete(playerRatings).run();
    tx.delete(savedLineups).run();
    tx.delete(players).run();
    tx.delete(teams).run();
    tx.delete(draftPicks).run();
    tx.delete(snapshots).run();

    const [snapshotRow] = tx
      .insert(snapshots)
      .values({
        season: currentSeason,
        importedAt: new Date().toISOString(),
        sourceFilename: options?.sourceFilename ?? "",
        rawMeta: {
          version: parsed.version,
          startingSeason: parsed.startingSeason,
          name: parsed.meta?.name,
          season: currentSeason,
          phase,
          salaryCap,
          minContract,
          maxContract,
          numTeams,
          cap: salaryCap,
        },
      })
      .returning({ id: snapshots.id })
      .all();
    const snapshotId = snapshotRow.id;

    const teamValues = parsed.teams.map((team) => {
      const budget = team.budget as
        | Record<string, number>
        | null
        | undefined;
      return {
        snapshotId,
        bbgmTid: team.tid,
        abbrev: team.abbrev ?? `T${team.tid}`,
        name: team.name ?? `Team ${team.tid}`,
        region: team.region ?? "",
        capUsed: capUsedByTid.get(team.tid) ?? 0,
        capMax: salaryCap,
        facilitiesLvl: budget?.facilities ?? 1,
        coachingLvl: budget?.coaching ?? 1,
        scoutingLvl: budget?.scouting ?? 1,
      };
    });
    chunkedInsert((rows) => {
      tx.insert(teams).values(rows).run();
    }, teamValues);

    const playerValues = parsed.players.map((p) => {
      const latest = latestRatings(p);
      const pos = resolvePos(p, latest);
      const name = resolveName(p);
      const bornYear = p.born?.year ?? currentSeason - 25;
      const age = currentSeason - bornYear;

      let jerseyNumber: string | null = null;
      const statsArr = p.stats ?? [];
      if (statsArr.length > 0) {
        const last = statsArr[statsArr.length - 1] as Record<string, unknown>;
        if (typeof last.jerseyNumber === "string") jerseyNumber = last.jerseyNumber;
        else if (typeof last.jerseyNumber === "number") jerseyNumber = String(last.jerseyNumber);
      }
      if (jerseyNumber === null) {
        const pAny = p as Record<string, unknown>;
        if (typeof pAny.jerseyNumber === "string") jerseyNumber = pAny.jerseyNumber;
        else if (typeof pAny.jerseyNumber === "number") jerseyNumber = String(pAny.jerseyNumber);
      }

      return {
        snapshotId,
        bbgmPid: intOr(p.pid, 0),
        name,
        pos,
        tid: intOr(p.tid, -1),
        age: intOr(age, 25),
        bornYear: intOr(bornYear, currentSeason - 25),
        contractAmount: p.contract?.amount ?? 0,
        contractExp: intOr(p.contract?.exp, currentSeason),
        draftYear: intOr(
          p.draft?.year,
          p.tid === -2 ? currentSeason : bornYear + 19,
        ),
        jerseyNumber,
        injuryJson:
          p.injury && p.injury.type
            ? {
                type: p.injury.type,
                gamesRemaining: intOr(p.injury.gamesRemaining, 0),
              }
            : null,
        awardsJson: (p.awards ?? [])
          .filter((a) => a.season != null && a.type != null)
          .map((a) => ({
            season: intOr(a.season as number, 0),
            type: a.type as string,
          })),
      };
    });

    chunkedInsert((rows) => {
      tx.insert(players).values(rows).run();
    }, playerValues);

    const insertedPlayerRows = tx
      .select({ id: players.id, bbgmPid: players.bbgmPid })
      .from(players)
      .where(eq(players.snapshotId, snapshotId))
      .all();
    const pidToRowId = new Map<number, number>();
    for (const row of insertedPlayerRows) {
      pidToRowId.set(row.bbgmPid, row.id);
    }

    const ratingsValues = parsed.players.map((p) => {
      const latest = latestRatings(p);
      return {
        playerId: pidToRowId.get(p.pid)!,
        hgt: intOr(latest.hgt, 50),
        stre: intOr(latest.stre, 50),
        spd: intOr(latest.spd, 50),
        jmp: intOr(latest.jmp, 50),
        endu: intOr(latest.endu, 50),
        ins: intOr(latest.ins, 50),
        dnk: intOr(latest.dnk, 50),
        ft: intOr(latest.ft, 50),
        fg: intOr(latest.fg, 50),
        tp: intOr(latest.tp, 50),
        oiq: intOr(latest.oiq, 50),
        diq: intOr(latest.diq, 50),
        drb: intOr(latest.drb, 50),
        pss: intOr(latest.pss, 50),
        reb: intOr(latest.reb, 50),
        ovr: intOr(latest.ovr, 50),
        pot: intOr(latest.pot, 50),
        fuzz: latest.fuzz ?? 0,
      };
    });

    chunkedInsert((rows) => {
      tx.insert(playerRatings).values(rows).run();
    }, ratingsValues);

    const statsValues: (typeof playerStats.$inferInsert)[] = [];
    for (const p of parsed.players) {
      const playerId = pidToRowId.get(p.pid)!;
      const eligible = (p.stats ?? [])
        .filter((s) => s.playoffs !== true && s.season <= currentSeason)
        .sort((a, b) => b.season - a.season)
        .filter((s, i, arr) => arr.findIndex((r) => r.season === s.season) === i)
        .slice(0, 2);

      for (const s of eligible) {
        statsValues.push({
          playerId,
          season: intOr(s.season, currentSeason),
          teamAbbr: abbrevByTid.get(s.tid) ?? "",
          gp: intOr(s.gp, 0),
          gs: intOr(s.gs, 0),
          min: s.min ?? 0,
          fgm: s.fg ?? 0,
          fga: s.fga ?? 0,
          tpm: s.tp ?? 0,
          tpa: s.tpa ?? 0,
          ftm: s.ft ?? 0,
          fta: s.fta ?? 0,
          orb: s.orb ?? 0,
          drb: s.drb ?? 0,
          ast: s.ast ?? 0,
          tov: s.tov ?? 0,
          stl: s.stl ?? 0,
          blk: s.blk ?? 0,
          pf: s.pf ?? 0,
          pts: s.pts ?? 0,
          per: 0,
        });
      }
    }
    chunkedInsert((rows) => {
      tx.insert(playerStats).values(rows).run();
    }, statsValues);

    const draftPickValues = parsed.draftPicks.map((pick) => ({
      snapshotId,
      ownedByTid: intOr(pick.tid, -1),
      originalTid: intOr(pick.originalTid, -1),
      season: intOr(pick.season, currentSeason + 1),
      round: intOr(pick.round, 1),
    }));
    chunkedInsert((rows) => {
      tx.insert(draftPicks).values(rows).run();
    }, draftPickValues);

    return { snapshotId };
  });

  return {
    snapshotId: result.snapshotId,
    season: currentSeason,
    counts: {
      teams: parsed.teams.length,
      players: parsed.players.length,
      activePlayers,
      freeAgents,
      draftProspects,
      draftPicks: parsed.draftPicks.length,
    },
  };
}
