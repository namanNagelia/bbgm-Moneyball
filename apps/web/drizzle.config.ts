import type { Config } from "drizzle-kit";

export default {
  schema: "./lib/ingest/schema.ts",
  out: "./drizzle",
  dialect: "sqlite",
  dbCredentials: {
    url: "../../data/league.db",
  },
} satisfies Config;
