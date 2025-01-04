import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import path from "path";
import * as schema from "./schema";

const DEFAULT_DB_PATH = path.resolve(__dirname, "../../data/league.db");

export function runMigrations(dbPath: string) {
  const sqlite = new Database(dbPath);
  const db = drizzle(sqlite, { schema });
  const migrationsFolder = path.resolve(__dirname, "../../drizzle");
  migrate(db, { migrationsFolder });
  return db;
}

const sqlite = new Database(DEFAULT_DB_PATH);
export const db = drizzle(sqlite, { schema });

export type DB = typeof db;
