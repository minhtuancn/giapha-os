// lib/db/prisma-client.ts
//
// The one Prisma client of the process, shared with PrismaAdapter: each client
// opens a pool of connections of its own. It uses a dynamic require to avoid
// TypeScript and bundler errors when @prisma/client is not installed.
/* eslint-disable @typescript-eslint/no-require-imports */

const globalForPrisma = globalThis as unknown as { __prisma: any };

function createPrismaClient(): any {
  const { PrismaClient } = require("@prisma/client");
  return new PrismaClient();
}

export const prisma: any = (globalForPrisma.__prisma ??= createPrismaClient());
