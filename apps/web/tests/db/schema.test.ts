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

  beforeAll(() => {
    const sqlite = new Database(":memory:");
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
});
