import { z } from "zod";

export const gameAttributesSchema = z
  .object({
    season: z.number().int(),
    phase: z.number().int(),
    userTid: z.number().int().optional(),
    salaryCap: z.number(),
    minContract: z.number(),
    maxContract: z.number(),
    numTeams: z.number().int().optional(),
  })
  .passthrough();

export type GameAttributes = z.infer<typeof gameAttributesSchema>;

export const playerRatingsSchema = z
  .object({
    season: z.number().int(),
    ovr: z.number().int(),
    pot: z.number().int(),
    fuzz: z.number(),
    pos: z.string(),
    skills: z.array(z.string()),
    hgt: z.number().int(),
    stre: z.number().int(),
    spd: z.number().int(),
    jmp: z.number().int(),
    endu: z.number().int(),
    ins: z.number().int(),
    dnk: z.number().int(),
    ft: z.number().int(),
    fg: z.number().int(),
    tp: z.number().int(),
    oiq: z.number().int(),
    diq: z.number().int(),
    drb: z.number().int(),
    pss: z.number().int(),
    reb: z.number().int(),
  })
  .passthrough();

export type PlayerRatings = z.infer<typeof playerRatingsSchema>;

export const playerStatsRowSchema = z
  .object({
    season: z.number().int(),
    tid: z.number().int(),
    playoffs: z.boolean(),
    gp: z.number().optional(),
    gs: z.number().optional(),
    min: z.number().optional(),
    fg: z.number().optional(),
    fga: z.number().optional(),
    fgAtRim: z.number().optional(),
    fgaAtRim: z.number().optional(),
    fgLowPost: z.number().optional(),
    fgaLowPost: z.number().optional(),
    fgMidRange: z.number().optional(),
    fgaMidRange: z.number().optional(),
    tp: z.number().optional(),
    tpa: z.number().optional(),
    ft: z.number().optional(),
    fta: z.number().optional(),
    pm: z.number().optional(),
    orb: z.number().optional(),
    drb: z.number().optional(),
    ast: z.number().optional(),
    tov: z.number().optional(),
    stl: z.number().optional(),
    blk: z.number().optional(),
    ba: z.number().optional(),
    pf: z.number().optional(),
    pts: z.number().optional(),
    dd: z.number().optional(),
    td: z.number().optional(),
    qd: z.number().optional(),
    fxf: z.number().optional(),
  })
  .passthrough();

export type PlayerStatsRow = z.infer<typeof playerStatsRowSchema>;

export const playerContractSchema = z
  .object({
    amount: z.number(),
    exp: z.number().int(),
    rookie: z.literal(true).optional(),
  })
  .passthrough();

export type PlayerContract = z.infer<typeof playerContractSchema>;

export const playerDraftSchema = z
  .object({
    year: z.number().int(),
    round: z.number().int(),
    pick: z.number().int(),
    tid: z.number().int(),
    originalTid: z.number().int(),
    pot: z.number().int(),
    ovr: z.number().int(),
  })
  .passthrough();

export type PlayerDraft = z.infer<typeof playerDraftSchema>;

export const playerSchema = z
  .object({
    pid: z.number().int(),
    tid: z.number().int(),
    firstName: z.string(),
    lastName: z.string(),
    pos: z.string(),
    born: z.object({
      year: z.number().int(),
      loc: z.string().optional(),
    }),
    ratings: z.array(playerRatingsSchema).min(1),
    stats: z.array(playerStatsRowSchema).default([]),
    contract: playerContractSchema,
    draft: playerDraftSchema,
    injury: z
      .object({
        type: z.string(),
        gamesRemaining: z.number().int(),
      })
      .passthrough()
      .optional(),
    awards: z
      .array(
        z
          .object({
            season: z.number().int(),
            type: z.string(),
          })
          .passthrough()
      )
      .default([]),
  })
  .passthrough();

export type PlayerExport = z.infer<typeof playerSchema>;

export const teamSeasonSchema = z
  .object({
    season: z.number().int(),
    won: z.number().int(),
    lost: z.number().int(),
    tied: z.number().int().optional(),
    otl: z.number().int().optional(),
  })
  .passthrough();

export type TeamSeason = z.infer<typeof teamSeasonSchema>;

export const teamSchema = z
  .object({
    tid: z.number().int(),
    abbrev: z.string(),
    name: z.string(),
    region: z.string(),
    pop: z.number().optional(),
    colors: z.array(z.string()).optional(),
    budget: z.any().optional(),
    seasons: z.array(teamSeasonSchema).default([]),
    stats: z.array(z.record(z.string(), z.any())).default([]),
  })
  .passthrough();

export type TeamExport = z.infer<typeof teamSchema>;

export const draftPickSchema = z
  .object({
    dpid: z.number().int().optional(),
    tid: z.number().int(),
    originalTid: z.number().int(),
    round: z.number().int(),
    pick: z.number().int(),
    season: z.number().int(),
  })
  .passthrough();

export type DraftPickExport = z.infer<typeof draftPickSchema>;

export const bbgmExportSchema = z
  .object({
    version: z.number(),
    meta: z
      .object({
        name: z.string(),
      })
      .passthrough()
      .optional(),
    startingSeason: z.number().int().optional(),
    gameAttributes: gameAttributesSchema,
    players: z.array(playerSchema),
    teams: z.array(teamSchema),
    draftPicks: z.array(draftPickSchema).default([]),
  })
  .passthrough();

export type BBGMExport = z.infer<typeof bbgmExportSchema>;
