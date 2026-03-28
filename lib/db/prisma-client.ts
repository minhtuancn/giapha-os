// lib/db/prisma-client.ts
//
// Prisma client singleton. This file is loaded at runtime only when
// DB_PROVIDER=prisma. It uses a dynamic require to avoid TypeScript
// and bundler errors when @prisma/client is not installed.
/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-require-imports */

const globalForPrisma = globalThis as unknown as { prisma: any };

function createPrismaClient(): any {
  const { PrismaClient } = require("@prisma/client");
  return new PrismaClient();
}

export const prisma: any = globalForPrisma.prisma || createPrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
