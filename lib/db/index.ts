// lib/db/index.ts

import { PrismaAdapter } from "./prisma-adapter";


// Optionally we could cache adapters per tenant, but since PrismaAdapter is lightweight,
// we can instantiate a new one or mutate a shared one. For safety, we instantiate a new one if tenantId is provided,
// or we just rely on the same PrismaClient underneath.

let cachedAdapter: PrismaAdapter | null = null;

export function getDb(explicitTenantId?: string): PrismaAdapter {
  const tenantId = explicitTenantId;
  


  // If tenantId is provided, we return a new adapter instance wrapping the same client,
  // so it can hold the tenantId state without polluting a global singleton.
  if (tenantId) {
    const globalForPrisma = globalThis as unknown as { __prisma: any };
    return new PrismaAdapter(globalForPrisma.__prisma, tenantId);
  }

  if (cachedAdapter) return cachedAdapter;
  cachedAdapter = new PrismaAdapter();
  return cachedAdapter;
}

export function resetDb(): void {
  cachedAdapter = null;
}
