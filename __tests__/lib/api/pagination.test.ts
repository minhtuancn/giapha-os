import { parsePagination, toPage } from "@/lib/api/pagination";

describe("pagination", () => {
  it("has a default and an upper limit, and survives nonsense", () => {
    expect(parsePagination({})).toEqual({ limit: 50, offset: 0 });
    expect(parsePagination({ limit: "10" }).limit).toBe(10);
    expect(parsePagination({ limit: "99999" }).limit).toBe(10_000);
    expect(parsePagination({ limit: "abc", cursor: "not-base64!!!" })).toEqual({ limit: 50, offset: 0 });
    expect(parsePagination({ limit: "-5" }).limit).toBe(1);
  });

  it("walks through every row once", () => {
    const rows = Array.from({ length: 25 }, (_, i) => i);
    const seen: number[] = [];
    let cursor: string | null = null;
    do {
      const page = parsePagination({ cursor, limit: 10 });
      const { data, pagination } = toPage(rows.slice(page.offset, page.offset + page.limit + 1), page);
      seen.push(...data);
      cursor = pagination.nextCursor;
      expect(pagination.hasMore).toBe(cursor !== null);
    } while (cursor);
    expect(seen).toEqual(rows);
  });
});
