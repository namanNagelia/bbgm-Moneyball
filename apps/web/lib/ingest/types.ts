import { z } from "zod";

const gameAttributeValue = z.any();

export const gameAttributesSchema = z
  .object({
    season: gameAttributeValue,
    phase: gameAttributeValue.optional(),
    userTid: gameAttributeValue.optional(),
    salaryCap: gameAttributeValue.optional(),
    minContract: gameAttributeValue.optional(),
    maxContract: gameAttributeValue.optional(),
    numTeams: gameAttributeValue.optional(),
  })
  .passthrough();

export function unwrapGameAttribute<T = unknown>(raw: unknown): T | undefined {
  if (raw == null) return undefined;
  if (Array.isArray(raw)) {
    const last = raw[raw.length - 1];
    if (last && typeof last === "object" && "value" in last) {
      return (last as { value: T }).value;
    }
    return undefined;
  }
  return raw as T;
}

export type GameAttributes = z.infer<typeof gameAttributesSchema>;

export const playerRatingsSchema = z
  .object({
    season: z.number(),
    ovr: z.number().optional(),
    pot: z.number().optional(),
    fuzz: z.number().optional(),
    pos: z.string().optional(),
    skills: z.array(z.string()).optional(),
    hgt: z.number().optional(),
    stre: z.number().optional(),
    spd: z.number().optional(),
    jmp: z.number().optional(),
    endu: z.number().optional(),
    ins: z.number().optional(),
    dnk: z.number().optional(),
    ft: z.number().optional(),
    fg: z.number().optional(),
    tp: z.number().optional(),
    oiq: z.number().optional(),
    diq: z.number().optional(),
    drb: z.number().optional(),
    pss: z.number().optional(),
    reb: z.number().optional(),
  })
  .passthrough();

export type PlayerRatings = z.infer<typeof playerRatingsSchema>;

export const playerStatsRowSchema = z
  .object({
    season: z.number(),
    tid: z.number(),
    playoffs: z.boolean().optional(),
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
    amount: z.number().optional(),
    exp: z.number().optional(),
    rookie: z.literal(true).optional(),
  })
  .passthrough();

export type PlayerContract = z.infer<typeof playerContractSchema>;

export const playerDraftSchema = z
  .object({
    year: z.number().optional(),
    round: z.number().optional(),
    pick: z.number().optional(),
    tid: z.number().optional(),
    originalTid: z.number().optional(),
    pot: z.number().optional(),
    ovr: z.number().optional(),
  })
  .passthrough();

export type PlayerDraft = z.infer<typeof playerDraftSchema>;

export const playerSchema = z
  .object({
    pid: z.number(),
    tid: z.number(),
    firstName: z.string().optional(),
    lastName: z.string().optional(),
    pos: z.string().optional(),
    born: z
      .object({
        year: z.number().optional(),
        loc: z.string().optional(),
      })
      .passthrough()
      .optional(),
    ratings: z.array(playerRatingsSchema).min(1),
    stats: z.array(playerStatsRowSchema).default([]),
    contract: playerContractSchema.optional(),
    draft: playerDraftSchema.optional(),
    injury: z
      .object({
        type: z.string().optional(),
        gamesRemaining: z.number().optional(),
      })
      .passthrough()
      .optional(),
    awards: z
      .array(
        z
          .object({
            season: z.number().optional(),
            type: z.string().optional(),
          })
          .passthrough()
      )
      .default([]),
  })
  .passthrough();

export type PlayerExport = z.infer<typeof playerSchema>;

export const teamSeasonSchema = z
  .object({
    season: z.number(),
    won: z.number().optional(),
    lost: z.number().optional(),
    tied: z.number().optional(),
    otl: z.number().optional(),
  })
  .passthrough();

export type TeamSeason = z.infer<typeof teamSeasonSchema>;

export const teamSchema = z
  .object({
    tid: z.number(),
    abbrev: z.string().optional(),
    name: z.string().optional(),
    region: z.string().optional(),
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
    dpid: z.number().optional(),
    tid: z.number(),
    originalTid: z.number(),
    round: z.number(),
    pick: z.number().optional(),
    season: z.number(),
  })
  .passthrough();

export type DraftPickExport = z.infer<typeof draftPickSchema>;

export const bbgmExportSchema = z
  .object({
    version: z.number().optional(),
    meta: z
      .object({
        name: z.string().optional(),
      })
      .passthrough()
      .optional(),
    startingSeason: z.number().optional(),
    gameAttributes: gameAttributesSchema,
    players: z.array(playerSchema),
    teams: z.array(teamSchema),
    draftPicks: z.array(draftPickSchema).default([]),
  })
  .passthrough();

export type BBGMExport = z.infer<typeof bbgmExportSchema>;
