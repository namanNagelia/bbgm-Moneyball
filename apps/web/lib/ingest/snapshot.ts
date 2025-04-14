import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import type * as schema from "../ingest/schema.js";
import {
  snapshots,
  teams,
  players,
  playerRatings,
  playerStats,
  draftPicks,
} from "../ingest/schema.js";
import type { BBGMExport } from "./types.js";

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

export function writeSnapshot(
  db: BetterSQLite3Database<typeof schema>,
  parsed: BBGMExport,
  options?: { sourceFilename?: string }
): SnapshotSummary {
  const { gameAttributes } = parsed;
  const currentSeason = gameAttributes.season;
  const salaryCap = gameAttributes.salaryCap;

  const capUsedByTid = new Map<number, number>();
  for (const player of parsed.players) {
    if (player.tid >= 0) {
      capUsedByTid.set(
        player.tid,
        (capUsedByTid.get(player.tid) ?? 0) + player.contract.amount
      );
    }
  }

  const abbrevByTid = new Map<number, string>();
  for (const team of parsed.teams) {
    abbrevByTid.set(team.tid, team.abbrev);
  }

  const activePlayers = parsed.players.filter((p) => p.tid >= 0).length;
  const freeAgents = parsed.players.filter((p) => p.tid === -1).length;
  const draftProspects = parsed.players.filter((p) => p.tid === -2).length;

  const result = db.transaction((tx) => {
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
          phase: gameAttributes.phase,
          salaryCap,
          minContract: gameAttributes.minContract,
          maxContract: gameAttributes.maxContract,
          numTeams: gameAttributes.numTeams,
          cap: salaryCap,
        },
      })
      .returning({ id: snapshots.id })
      .all();
    const snapshotId = snapshotRow.id;

    if (parsed.teams.length > 0) {
      tx.insert(teams)
        .values(
          parsed.teams.map((team) => {
            const seasonEntry =
              team.seasons.find((s) => s.season === currentSeason) ??
              team.seasons[0];

            const budget = team.budget as
              | Record<string, number>
              | null
              | undefined;
            const facilitiesLvl = budget?.facilities ?? 1;
            const coachingLvl = budget?.coaching ?? 1;
            const scoutingLvl = budget?.scouting ?? 1;

            return {
              snapshotId,
              bbgmTid: team.tid,
              abbrev: team.abbrev,
              name: team.name,
              region: team.region,
              capUsed: capUsedByTid.get(team.tid) ?? 0,
              capMax: salaryCap,
              facilitiesLvl,
              coachingLvl,
              scoutingLvl,
            };
          })
        )
        .run();
    }

    const pidToRowId = new Map<number, number>();

    for (const player of parsed.players) {
      let jerseyNumber: string | null = null;
      const statsArr = player.stats ?? [];
      if (statsArr.length > 0) {
        const lastStats = statsArr[statsArr.length - 1] as Record<
          string,
          unknown
        >;
        if (typeof lastStats.jerseyNumber === "string") {
          jerseyNumber = lastStats.jerseyNumber;
        } else if (typeof lastStats.jerseyNumber === "number") {
          jerseyNumber = String(lastStats.jerseyNumber);
        }
      }
      if (jerseyNumber === null) {
        const pAny = player as Record<string, unknown>;
        if (typeof pAny.jerseyNumber === "string") {
          jerseyNumber = pAny.jerseyNumber;
        } else if (typeof pAny.jerseyNumber === "number") {
          jerseyNumber = String(pAny.jerseyNumber);
        }
      }

      const [playerRow] = tx
        .insert(players)
        .values({
          snapshotId,
          bbgmPid: player.pid,
          name: `${player.firstName} ${player.lastName}`,
          pos: player.pos,
          tid: player.tid,
          age: currentSeason - player.born.year,
          bornYear: player.born.year,
          contractAmount: player.contract.amount,
          contractExp: player.contract.exp,
          draftYear: player.draft.year,
          jerseyNumber,
          injuryJson: player.injury ?? null,
          awardsJson: player.awards ?? [],
        })
        .returning({ id: players.id })
        .all();
      pidToRowId.set(player.pid, playerRow.id);
    }

    const ratingsValues = parsed.players.map((player) => {
      const sorted = [...player.ratings].sort((a, b) => b.season - a.season);
      const latest = sorted[0];
      const playerId = pidToRowId.get(player.pid)!;

      return {
        playerId,
        hgt: latest.hgt,
        stre: latest.stre,
        spd: latest.spd,
        jmp: latest.jmp,
        endu: latest.endu,
        ins: latest.ins,
        dnk: latest.dnk,
        ft: latest.ft,
        fg: latest.fg,
        tp: latest.tp,
        oiq: latest.oiq,
        diq: latest.diq,
        drb: latest.drb,
        pss: latest.pss,
        reb: latest.reb,
        ovr: latest.ovr,
        pot: latest.pot,
        fuzz: latest.fuzz,
      };
    });

    if (ratingsValues.length > 0) {
      tx.insert(playerRatings).values(ratingsValues).run();
    }

    const statsValues: (typeof playerStats.$inferInsert)[] = [];

    for (const player of parsed.players) {
      const playerId = pidToRowId.get(player.pid)!;

      const eligible = (player.stats ?? [])
        .filter((s) => !s.playoffs && s.season <= currentSeason)
        .sort((a, b) => b.season - a.season)
        .filter((s, i, arr) => arr.findIndex((r) => r.season === s.season) === i)
        .slice(0, 2);

      for (const s of eligible) {
        const teamAbbr = abbrevByTid.get(s.tid) ?? "";
        statsValues.push({
          playerId,
          season: s.season,
          teamAbbr,
          gp: s.gp ?? 0,
          gs: s.gs ?? 0,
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

    if (statsValues.length > 0) {
      tx.insert(playerStats).values(statsValues).run();
    }

    if (parsed.draftPicks.length > 0) {
      tx.insert(draftPicks)
        .values(
          parsed.draftPicks.map((pick) => ({
            snapshotId,
            ownedByTid: pick.tid,
            originalTid: pick.originalTid,
            season: pick.season,
            round: pick.round,
          }))
        )
        .run();
    }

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
