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
