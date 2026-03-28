// __tests__/lib/db/types.test.ts
import type {
  DatabaseAdapter,
  QueryBuilder,
  QueryResult,
  QueryOptions,
  Filter,
} from "@/lib/db/types";

describe("DatabaseAdapter types", () => {
  test("QueryResult has data and error fields", () => {
    const result: QueryResult<{ id: string }> = { data: [{ id: "1" }] };
    expect(result.data).toHaveLength(1);
    expect(result.error).toBeUndefined();
  });

  test("QueryResult can carry error", () => {
    const result: QueryResult<{ id: string }> = {
      data: [],
      error: "Not found",
    };
    expect(result.error).toBe("Not found");
  });

  test("Filter has required fields", () => {
    const filter: Filter = { column: "name", operator: "eq", value: "test" };
    expect(filter.column).toBe("name");
    expect(filter.operator).toBe("eq");
  });

  test("QueryOptions has all optional fields", () => {
    const opts: QueryOptions = {
      select: "id, name",
      filters: [{ column: "id", operator: "eq", value: "1" }],
      order: { column: "name", ascending: true },
      limit: 10,
      offset: 0,
    };
    expect(opts.limit).toBe(10);
  });
});

import { getDb, resetDb } from "@/lib/db";

describe("getDb factory", () => {
  const originalEnv = process.env.DB_PROVIDER;

  afterEach(() => {
    resetDb();
    if (originalEnv === undefined) {
      delete process.env.DB_PROVIDER;
    } else {
      process.env.DB_PROVIDER = originalEnv;
    }
  });

  test("returns SupabaseAdapter by default", () => {
    delete process.env.DB_PROVIDER;
    const db = getDb();
    expect(db.constructor.name).toBe("SupabaseAdapter");
  });

  test("returns SupabaseAdapter when DB_PROVIDER=supabase", () => {
    process.env.DB_PROVIDER = "supabase";
    const db = getDb();
    expect(db.constructor.name).toBe("SupabaseAdapter");
  });

  test("throws for unknown DB_PROVIDER", () => {
    process.env.DB_PROVIDER = "unknown";
    expect(() => getDb()).toThrow("Unknown DB_PROVIDER: unknown");
  });
});
