import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { eq } from "drizzle-orm";
import * as schema from "../../lib/ingest/schema.js";
import { parseExport } from "../../lib/ingest/parse.js";
import { writeSnapshot } from "../../lib/ingest/snapshot.js";

const FIXTURE_PATH = path.resolve(__dirname, "../fixtures/tiny-export.json");
const MIGRATIONS_FOLDER = path.resolve(__dirname, "../../drizzle");

function makeDb() {
  const sqlite = new Database(":memory:");
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  return db;
}

describe("writeSnapshot", () => {
  it("end-to-end snapshot write returns correct summary", () => {
    const db = makeDb();
    const parsed = parseExport(readFileSync(FIXTURE_PATH));
    const summary = writeSnapshot(db, parsed, {
      sourceFilename: "tiny-export.json",
    });

    expect(summary.season).toBe(2027);
    expect(summary.counts.teams).toBe(3);
    expect(summary.counts.players).toBe(9);
    expect(summary.counts.activePlayers).toBe(6);
    expect(summary.counts.freeAgents).toBe(1);
    expect(summary.counts.draftProspects).toBe(2);
    expect(summary.counts.draftPicks).toBe(5);

    const snapshotRows = db.select().from(schema.snapshots).all();
    expect(snapshotRows).toHaveLength(1);
    expect(snapshotRows[0].id).toBe(summary.snapshotId);
    expect(snapshotRows[0].season).toBe(2027);
    expect(snapshotRows[0].sourceFilename).toBe("tiny-export.json");

    const teamRows = db.select().from(schema.teams).all();
    expect(teamRows).toHaveLength(3);

    const playerRows = db.select().from(schema.players).all();
    expect(playerRows).toHaveLength(9);

    const draftPickRows = db.select().from(schema.draftPicks).all();
    expect(draftPickRows).toHaveLength(5);
  });

  it("ratings row count equals player count", () => {
    const db = makeDb();
    const parsed = parseExport(readFileSync(FIXTURE_PATH));
    writeSnapshot(db, parsed, { sourceFilename: "tiny-export.json" });

    const ratingRows = db.select().from(schema.playerRatings).all();
    expect(ratingRows).toHaveLength(9);
  });

  it("ratings row contains latest season values for a known player", () => {
    const db = makeDb();
    const parsed = parseExport(readFileSync(FIXTURE_PATH));
    writeSnapshot(db, parsed, { sourceFilename: "tiny-export.json" });

    const playerRow = db
      .select()
      .from(schema.players)
      .where(eq(schema.players.bbgmPid, 1))
      .get();
    expect(playerRow).toBeDefined();

    const ratingsRow = db
      .select()
      .from(schema.playerRatings)
      .where(eq(schema.playerRatings.playerId, playerRow!.id))
      .get();
    expect(ratingsRow).toBeDefined();
    expect(ratingsRow!.ovr).toBe(74);
    expect(ratingsRow!.hgt).toBe(38);
    expect(ratingsRow!.spd).toBe(82);
    expect(ratingsRow!.pss).toBe(80);
    expect(ratingsRow!.pot).toBe(78);
    expect(ratingsRow!.fuzz).toBe(0);
  });

  it("player stats limited to 2 most recent seasons per player", () => {
    const db = makeDb();
    const parsed = parseExport(readFileSync(FIXTURE_PATH));
    writeSnapshot(db, parsed, { sourceFilename: "tiny-export.json" });

    const playerRow = db
      .select()
      .from(schema.players)
      .where(eq(schema.players.bbgmPid, 1))
      .get();
    expect(playerRow).toBeDefined();

    const statsRows = db
      .select()
      .from(schema.playerStats)
      .where(eq(schema.playerStats.playerId, playerRow!.id))
      .all();
    expect(statsRows).toHaveLength(2);

    const seasons = statsRows.map((r) => r.season).sort();
    expect(seasons).toEqual([2026, 2027]);
  });

  it("players with no stats produce no stats rows", () => {
    const db = makeDb();
    const parsed = parseExport(readFileSync(FIXTURE_PATH));
    writeSnapshot(db, parsed, { sourceFilename: "tiny-export.json" });

    const playerRow = db
      .select()
      .from(schema.players)
      .where(eq(schema.players.bbgmPid, 7))
      .get();
    expect(playerRow).toBeDefined();

    const statsRows = db
      .select()
      .from(schema.playerStats)
      .where(eq(schema.playerStats.playerId, playerRow!.id))
      .all();
    expect(statsRows).toHaveLength(0);
  });

  it("transaction atomicity — failed write leaves snapshots table empty", () => {
    const db = makeDb();
    const parsed = parseExport(readFileSync(FIXTURE_PATH));

    const brokenParsed = {
      ...parsed,
      players: [
        ...parsed.players,
        { ...parsed.players[0] },
      ],
    };

    expect(() =>
      writeSnapshot(db, brokenParsed as typeof parsed, {
        sourceFilename: "broken.json",
      })
    ).toThrow();

    const snapshotRows = db.select().from(schema.snapshots).all();
    expect(snapshotRows).toHaveLength(0);

    const playerRows = db.select().from(schema.players).all();
    expect(playerRows).toHaveLength(0);
  });

  it("dedup player_stats by season — mid-season trade with duplicate season rows", () => {
    const db = makeDb();
    const parsed = parseExport(readFileSync(FIXTURE_PATH));

    const targetPlayer = parsed.players[0];
    const duplicateStats = targetPlayer.stats.find(
      (s) => s.season === 2027 && !s.playoffs
    );
    if (duplicateStats) {
      targetPlayer.stats = [...targetPlayer.stats];
      targetPlayer.stats.push({
        ...duplicateStats,
        tid: duplicateStats.tid === 0 ? 1 : 0,
      });
    }

    expect(() =>
      writeSnapshot(db, parsed, { sourceFilename: "test-dedup.json" })
    ).not.toThrow();

    const playerRow = db
      .select()
      .from(schema.players)
      .where(eq(schema.players.bbgmPid, targetPlayer.pid))
      .get();
    expect(playerRow).toBeDefined();

    const statsRows = db
      .select()
      .from(schema.playerStats)
      .where(eq(schema.playerStats.playerId, playerRow!.id))
      .all();

    const season2027Stats = statsRows.filter((r) => r.season === 2027);
    expect(season2027Stats).toHaveLength(1);
  });
});
