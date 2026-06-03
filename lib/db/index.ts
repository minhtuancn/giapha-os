import { getDb } from "@/lib/db";
// lib/db/index.ts

import { PrismaAdapter } from "./prisma-adapter";

let cachedAdapter: PrismaAdapter | null = null;

export function getDb(): PrismaAdapter {
  if (cachedAdapter) return cachedAdapter;
  cachedAdapter = new PrismaAdapter();
  return cachedAdapter;
}

export function resetDb(): void {
  cachedAdapter = null;
}
