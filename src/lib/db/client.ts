import postgres from "postgres";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as schema from "./schema";

type Database = PostgresJsDatabase<typeof schema>;

const globalForDatabase = globalThis as typeof globalThis & {
  darasaniSql?: ReturnType<typeof postgres>;
  darasaniDb?: Database;
};

export function getDb(): Database {
  if (globalForDatabase.darasaniDb) return globalForDatabase.darasaniDb;

  const connectionString =
    process.env.DATABASE_URL_POOLED || process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error("Database connection is not configured.");
  }

  const client =
    globalForDatabase.darasaniSql ??
    postgres(connectionString, {
      max: 5,
      idle_timeout: 20,
      connect_timeout: 10,
      ssl: "require",
      prepare: false,
    });

  globalForDatabase.darasaniSql = client;
  globalForDatabase.darasaniDb = drizzle(client, { schema });
  return globalForDatabase.darasaniDb;
}
