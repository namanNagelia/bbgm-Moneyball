import path from "path";
import { runMigrations } from "../lib/db/client";

const dbPath = path.resolve(__dirname, "../../../data/league.db");
runMigrations(dbPath);
console.log("Migrations applied to", dbPath);
