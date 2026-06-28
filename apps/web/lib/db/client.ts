import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import fs from "fs";
import path from "path";
import * as schema from "../ingest/schema";

function defaultDbPath(): string {
  if (process.env.BBGM_DB_PATH) return process.env.BBGM_DB_PATH;
  return path.resolve(process.cwd(), "..", "..", "data", "league.db");
}

function openDatabase(dbPath: string): Database.Database {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  return new Database(dbPath);
}

export function runMigrations(dbPath: string) {
  const sqlite = openDatabase(dbPath);
  const db = drizzle(sqlite, { schema });
  const migrationsFolder = path.resolve(process.cwd(), "drizzle");
  migrate(db, { migrationsFolder });
  return db;
}

type SchemaDB = ReturnType<typeof runMigrations>;

let _db: SchemaDB | null = null;

export function getDb(): SchemaDB {
  if (!_db) {
    const sqlite = openDatabase(defaultDbPath());
    _db = drizzle(sqlite, { schema });
  }
  return _db;
}

export type DB = SchemaDB;
