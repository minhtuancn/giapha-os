/**
 * Tests for lib/db/index.ts (getDb / resetDb)
 * Phase 2C - A6: Test Coverage
 */

import { getDb, resetDb } from "@/lib/db/index";

describe("lib/db/index.ts", () => {
  beforeEach(() => {
    resetDb();
  });

  test("getDb returns a PrismaAdapter instance", () => {
    const db = getDb();
    expect(db).toBeDefined();
    expect(typeof db.from).toBe("function");
  });

  test("getDb caches the adapter (singleton)", () => {
    const a = getDb();
    const b = getDb();
    expect(a).toBe(b);
  });

  test("resetDb clears the cached adapter", () => {
    const a = getDb();
    resetDb();
    const b = getDb();
    expect(a).not.toBe(b);
  });
});
