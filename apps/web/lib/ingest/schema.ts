import {
  sqliteTable,
  integer,
  text,
  real,
  primaryKey,
  unique,
} from "drizzle-orm/sqlite-core";

export const snapshots = sqliteTable("snapshots", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  season: integer("season").notNull(),
  importedAt: text("imported_at").notNull(),
  sourceFilename: text("source_filename").notNull(),
  rawMeta: text("raw_meta", { mode: "json" })
    .$type<{ cap: number; season: number; phase: number; [key: string]: unknown }>()
    .notNull(),
});

export const players = sqliteTable(
  "players",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    snapshotId: integer("snapshot_id")
      .notNull()
      .references(() => snapshots.id),
    bbgmPid: integer("bbgm_pid").notNull(),
    name: text("name").notNull(),
    pos: text("pos").notNull(),
    tid: integer("tid").notNull(),
    age: integer("age").notNull(),
    bornYear: integer("born_year").notNull(),
    contractAmount: real("contract_amount").notNull(),
    contractExp: integer("contract_exp").notNull(),
    draftYear: integer("draft_year").notNull(),
    jerseyNumber: text("jersey_number"),
    injuryJson: text("injury_json", { mode: "json" }).$type<{
      type: string;
      gamesRemaining: number;
    } | null>(),
    awardsJson: text("awards_json", { mode: "json" }).$type<
      Array<{ season: number; type: string }>
    >(),
  },
  (t) => [unique("players_snapshot_bbgm_pid").on(t.snapshotId, t.bbgmPid)]
);

export const playerRatings = sqliteTable("player_ratings", {
  playerId: integer("player_id")
    .primaryKey()
    .references(() => players.id),
  hgt: integer("hgt").notNull(),
  stre: integer("stre").notNull(),
  spd: integer("spd").notNull(),
  jmp: integer("jmp").notNull(),
  endu: integer("endu").notNull(),
  ins: integer("ins").notNull(),
  dnk: integer("dnk").notNull(),
  ft: integer("ft").notNull(),
  fg: integer("fg").notNull(),
  tp: integer("tp").notNull(),
  oiq: integer("oiq").notNull(),
  diq: integer("diq").notNull(),
  drb: integer("drb").notNull(),
  pss: integer("pss").notNull(),
  reb: integer("reb").notNull(),
  ovr: integer("ovr").notNull(),
  pot: integer("pot").notNull(),
  fuzz: real("fuzz").notNull(),
});

export const playerStats = sqliteTable(
  "player_stats",
  {
    playerId: integer("player_id")
      .notNull()
      .references(() => players.id),
    season: integer("season").notNull(),
    teamAbbr: text("team_abbr").notNull(),
    gp: integer("gp").notNull(),
    gs: integer("gs").notNull(),
    min: real("min").notNull(),
    fgm: real("fgm").notNull(),
    fga: real("fga").notNull(),
    tpm: real("tpm").notNull(),
    tpa: real("tpa").notNull(),
    ftm: real("ftm").notNull(),
    fta: real("fta").notNull(),
    orb: real("orb").notNull(),
    drb: real("drb").notNull(),
    ast: real("ast").notNull(),
    tov: real("tov").notNull(),
    stl: real("stl").notNull(),
    blk: real("blk").notNull(),
    pf: real("pf").notNull(),
    pts: real("pts").notNull(),
    per: real("per").notNull(),
  },
  (t) => [primaryKey({ columns: [t.playerId, t.season] })]
);

export const teams = sqliteTable(
  "teams",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    snapshotId: integer("snapshot_id")
      .notNull()
      .references(() => snapshots.id),
    bbgmTid: integer("bbgm_tid").notNull(),
    abbrev: text("abbrev").notNull(),
    name: text("name").notNull(),
    region: text("region").notNull(),
    capUsed: real("cap_used").notNull(),
    capMax: real("cap_max").notNull(),
    facilitiesLvl: integer("facilities_lvl").notNull(),
    coachingLvl: integer("coaching_lvl").notNull(),
    scoutingLvl: integer("scouting_lvl").notNull(),
  },
  (t) => [unique("teams_snapshot_bbgm_tid").on(t.snapshotId, t.bbgmTid)]
);

export const draftPicks = sqliteTable("draft_picks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  snapshotId: integer("snapshot_id")
    .notNull()
    .references(() => snapshots.id),
  ownedByTid: integer("owned_by_tid").notNull(),
  originalTid: integer("original_tid").notNull(),
  season: integer("season").notNull(),
  round: integer("round").notNull(),
});

export const playerComposites = sqliteTable("player_composites", {
  playerId: integer("player_id")
    .primaryKey()
    .references(() => players.id),
  shootingThreePointer: real("shooting_three_pointer").notNull(),
  shootingAtRim: real("shooting_at_rim").notNull(),
  shootingLowPost: real("shooting_low_post").notNull(),
  shootingMidRange: real("shooting_mid_range").notNull(),
  usage: real("usage").notNull(),
  passing: real("passing").notNull(),
  dribbling: real("dribbling").notNull(),
  pace: real("pace").notNull(),
  drawingFouls: real("drawing_fouls").notNull(),
  defense: real("defense").notNull(),
  defenseInterior: real("defense_interior").notNull(),
  defensePerimeter: real("defense_perimeter").notNull(),
  stealing: real("stealing").notNull(),
  blocking: real("blocking").notNull(),
  rebounding: real("rebounding").notNull(),
  fouling: real("fouling").notNull(),
  jumpBall: real("jump_ball").notNull(),
  athleticism: real("athleticism").notNull(),
  endurance: real("endurance").notNull(),
  turnovers: real("turnovers").notNull(),
});

export const playerValue = sqliteTable("player_value", {
  playerId: integer("player_id")
    .primaryKey()
    .references(() => players.id),
  formulaVersion: text("formula_version").notNull(),
  trueValue: real("true_value").notNull(),
  offenseScore: real("offense_score").notNull(),
  defenseScore: real("defense_score").notNull(),
  reboundScore: real("rebound_score").notNull(),
  durabilityScore: real("durability_score").notNull(),
  foulRisk: real("foul_risk").notNull(),
  computedAt: text("computed_at").notNull(),
});

export const playerArchetype = sqliteTable("player_archetype", {
  playerId: integer("player_id")
    .primaryKey()
    .references(() => players.id),
  primary: text("primary").notNull(),
  secondary: text("secondary"),
  confidence: real("confidence").notNull(),
  rulesVersion: text("rules_version").notNull(),
});

export const draftProjection = sqliteTable("draft_projection", {
  playerId: integer("player_id")
    .primaryKey()
    .references(() => players.id),
  peakAge: integer("peak_age").notNull(),
  projectedRatingsJson: text("projected_ratings_json", { mode: "json" })
    .$type<Record<string, number>>()
    .notNull(),
  projectedTrueValue: real("projected_true_value").notNull(),
  formulaVersion: text("formula_version").notNull(),
});

export const savedLineups = sqliteTable("saved_lineups", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  snapshotId: integer("snapshot_id")
    .notNull()
    .references(() => snapshots.id),
  teamTid: integer("team_tid"),
  name: text("name").notNull(),
  pgPid: integer("pg_pid").notNull(),
  sgPid: integer("sg_pid").notNull(),
  sfPid: integer("sf_pid").notNull(),
  pfPid: integer("pf_pid").notNull(),
  cPid: integer("c_pid").notNull(),
  notes: text("notes"),
  synergyOff: real("synergy_off"),
  synergyDef: real("synergy_def"),
  synergyReb: real("synergy_reb"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const playerNotes = sqliteTable("player_notes", {
  playerId: integer("player_id")
    .primaryKey()
    .references(() => players.id),
  body: text("body").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value", { mode: "json" }).$type<any>().notNull(),
});
