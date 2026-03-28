// lib/db/index.ts

import type { DatabaseAdapter } from "./types";

let cachedAdapter: DatabaseAdapter | null = null;

/**
 * Returns a DatabaseAdapter instance based on the DB_PROVIDER env var.
 * Defaults to "supabase". Caches the instance for reuse.
 */
export function getDb(): DatabaseAdapter {
  if (cachedAdapter) return cachedAdapter;

  const provider = process.env.DB_PROVIDER ?? "supabase";

  switch (provider) {
    case "supabase": {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { SupabaseAdapter } = require("./supabase-adapter");
      cachedAdapter = new SupabaseAdapter();
      break;
    }
    case "prisma": {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { PrismaAdapter } = require("./prisma-adapter");
      cachedAdapter = new PrismaAdapter();
      break;
    }
    default:
      throw new Error(`Unknown DB_PROVIDER: ${provider}`);
  }

  return cachedAdapter!;
}

/**
 * Resets the cached adapter instance. Used in tests to allow
 * switching DB_PROVIDER between test cases.
 */
export function resetDb(): void {
  cachedAdapter = null;
}
