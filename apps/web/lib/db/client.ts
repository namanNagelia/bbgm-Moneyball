import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import path from "path";
import * as schema from "../ingest/schema";

const DEFAULT_DB_PATH = path.resolve(__dirname, "../../data/league.db");

export function runMigrations(dbPath: string) {
  const sqlite = new Database(dbPath);
  const db = drizzle(sqlite, { schema });
  const migrationsFolder = path.resolve(__dirname, "../../drizzle");
  migrate(db, { migrationsFolder });
  return db;
}

let _db: ReturnType<typeof drizzle> | null = null;

export function getDb() {
  if (!_db) {
    const sqlite = new Database(DEFAULT_DB_PATH);
    _db = drizzle(sqlite, { schema });
  }
  return _db;
}

export type DB = ReturnType<typeof drizzle>;
