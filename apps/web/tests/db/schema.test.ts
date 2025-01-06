import { describe, it, expect, beforeAll } from "vitest";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import path from "path";

const MIGRATIONS_FOLDER = path.resolve(__dirname, "../../drizzle");

function getExistingTables(db: Database.Database): string[] {
  const rows = db
    .prepare(
      `SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '__drizzle_%'`
    )
    .all() as Array<{ name: string }>;
  return rows.map((r) => r.name);
}

describe("Drizzle schema migrations (in-memory)", () => {
  let tables: string[];
  let sqlite: Database.Database;

  beforeAll(() => {
    sqlite = new Database(":memory:");
    const db = drizzle(sqlite);
    migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
    tables = getExistingTables(sqlite);
  });

  it("creates all §5.1 raw snapshot tables", () => {
    const expected = [
      "snapshots",
      "players",
      "player_ratings",
      "player_stats",
      "teams",
      "draft_picks",
    ];
    for (const table of expected) {
      expect(tables, `expected table "${table}" to exist`).toContain(table);
    }
  });

  it("creates all §5.2 derived tables", () => {
    const expected = [
      "player_composites",
      "player_value",
      "player_archetype",
      "draft_projection",
    ];
    for (const table of expected) {
      expect(tables, `expected table "${table}" to exist`).toContain(table);
    }
  });

  it("creates all §5.3 user data tables", () => {
    const expected = ["saved_lineups", "player_notes", "settings"];
    for (const table of expected) {
      expect(tables, `expected table "${table}" to exist`).toContain(table);
    }
  });

  it("player_stats has composite PK (player_id, season)", () => {
    const info = sqlite
      .prepare(`PRAGMA table_info('player_stats')`)
      .all() as Array<{ name: string; pk: number }>;
    const playerIdCol = info.find((c) => c.name === "player_id");
    const seasonCol = info.find((c) => c.name === "season");
    expect(playerIdCol?.pk, "player_id should be part of composite PK").toBeGreaterThan(0);
    expect(seasonCol?.pk, "season should be part of composite PK").toBeGreaterThan(0);
  });

  it("player_ratings has all 15 raw rating columns plus player_id FK", () => {
    const info = sqlite
      .prepare(`PRAGMA table_info('player_ratings')`)
      .all() as Array<{ name: string; pk: number }>;
    const ratingColumns = [
      "hgt",
      "stre",
      "spd",
      "jmp",
      "endu",
      "ins",
      "dnk",
      "ft",
      "fg",
      "tp",
      "oiq",
      "diq",
      "drb",
      "pss",
      "reb",
    ];
    for (const col of ratingColumns) {
      expect(
        info.map((c) => c.name),
        `player_ratings should have column ${col}`
      ).toContain(col);
    }
    const playerIdCol = info.find((c) => c.name === "player_id");
    expect(playerIdCol?.pk, "player_id should be PK = 1").toBe(1);
  });

  it("player_ratings has FK to players table", () => {
    const fks = sqlite
      .prepare(`PRAGMA foreign_key_list('player_ratings')`)
      .all() as Array<{ table: string }>;
    expect(
      fks.some((fk) => fk.table === "players"),
      "player_ratings should have FK to players"
    ).toBe(true);
  });

  it("players has unique index on (snapshot_id, bbgm_pid)", () => {
    const indexes = sqlite
      .prepare(`PRAGMA index_list('players')`)
      .all() as Array<{ name: string; unique: number }>;
    const uniqueIndexes = indexes.filter((idx) => idx.unique);
    let found = false;
    for (const idx of uniqueIndexes) {
      const indexInfo = sqlite
        .prepare(`PRAGMA index_info('${idx.name}')`)
        .all() as Array<{ name: string }>;
      const cols = indexInfo.map((c) => c.name);
      if (cols.includes("snapshot_id") && cols.includes("bbgm_pid")) {
        found = true;
        break;
      }
    }
    expect(found, "players should have unique index on (snapshot_id, bbgm_pid)").toBe(true);
  });

  it("saved_lineups.team_tid is nullable", () => {
    const info = sqlite
      .prepare(`PRAGMA table_info('saved_lineups')`)
      .all() as Array<{ name: string; notnull: number }>;
    const teamTidCol = info.find((c) => c.name === "team_tid");
    expect(teamTidCol?.notnull, "team_tid should be nullable").toBe(0);
  });
});
