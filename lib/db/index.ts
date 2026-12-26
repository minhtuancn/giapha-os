// lib/db/index.ts

import { PrismaAdapter } from "./prisma-adapter";


let cachedAdapter: PrismaAdapter | null = null;

/**
 * Database access.
 *
 * Pass the caller's family (or families) to confine every tenant-owned table
 * to them. Resolve that scope with `tenantScope(auth)` in API routes or
 * `getScopedDb()` in server components and actions; never from a raw request
 * header, which may be missing or forged.
 *
 * Without a scope the adapter sees every family: only for platform
 * administration, cron jobs, authentication and explicitly public pages.
 */
export function getDb(tenantScope?: string | string[]): PrismaAdapter {
  if (tenantScope) {
    const globalForPrisma = globalThis as unknown as { __prisma: any };
    return new PrismaAdapter(globalForPrisma.__prisma, tenantScope);
  }

  if (cachedAdapter) return cachedAdapter;
  cachedAdapter = new PrismaAdapter();
  return cachedAdapter;
}

export function resetDb(): void {
  cachedAdapter = null;
}
