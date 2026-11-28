import "dotenv/config";

import { defineConfig } from "drizzle-kit";
import { resolve } from "node:path";

const databaseUrl =
  process.env.DATABASE_URL ||
  process.env.DATABASE_POSTGRES_URL ||
  process.env.POSTGRES_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL, DATABASE_POSTGRES_URL ou POSTGRES_URL não foi definida");
}

const connectionUrl = new URL(databaseUrl);
connectionUrl.searchParams.set("sslmode", "verify-full");
connectionUrl.searchParams.set(
  "sslrootcert",
  resolve(process.env.SUPABASE_DB_CA_PATH || "prod-ca-2021.crt"),
);

export default defineConfig({
  out: "./drizzle",
  schema: "./src/db/schema.ts",
  dialect: "postgresql",
  dbCredentials: {
    url: connectionUrl.toString(),
  },
});
