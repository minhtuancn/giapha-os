import { parsePagination, createCursor, buildPaginationMeta } from "@/lib/api/pagination";

describe("parsePagination", () => {
  it("returns defaults when no params", () => {
    const result = parsePagination({});
    expect(result.limit).toBe(50);
    expect(result.cursorCreatedAt).toBeNull();
    expect(result.cursorId).toBeNull();
  });

  it("respects custom limit", () => {
    const result = parsePagination({ limit: 10 });
    expect(result.limit).toBe(10);
  });

  it("clamps limit to MAX", () => {
    const result = parsePagination({ limit: 500 });
    expect(result.limit).toBe(200);
  });

  it("decodes a valid cursor", () => {
    const cursor = Buffer.from("2026-01-15T10:00:00Z_uuid-123", "utf-8").toString("base64");
    const result = parsePagination({ cursor });
    expect(result.cursorCreatedAt).toBe("2026-01-15T10:00:00Z");
    expect(result.cursorId).toBe("uuid-123");
  });

  it("handles invalid cursor gracefully", () => {
    const result = parsePagination({ cursor: "not-base64!!!" });
    expect(result.cursorCreatedAt).toBeNull();
    expect(result.cursorId).toBeNull();
  });
});

describe("createCursor", () => {
  it("creates a cursor from created_at and id", () => {
    const cursor = createCursor({ created_at: "2026-01-15T10:00:00Z", id: "abc-123" });
    expect(cursor).toBeTruthy();
    const decoded = Buffer.from(cursor!, "base64").toString("utf-8");
    expect(decoded).toBe("2026-01-15T10:00:00Z_abc-123");
  });

  it("returns null when created_at is missing", () => {
    expect(createCursor({ created_at: null, id: "abc" })).toBeNull();
  });
});

describe("buildPaginationMeta", () => {
  interface Item { created_at: string; id: string }

  it("returns hasMore=false when fewer items than limit", () => {
    const items: Item[] = [
      { created_at: "2026-01-01T00:00:00Z", id: "1" },
      { created_at: "2026-01-02T00:00:00Z", id: "2" },
    ];
    const meta = buildPaginationMeta(items, 10);
    expect(meta.hasMore).toBe(false);
    expect(meta.nextCursor).toBeNull();
  });

  it("returns hasMore=true when more items than limit", () => {
    const items: Item[] = Array.from({ length: 15 }, (_, i) => ({
      created_at: `2026-01-${String(i + 1).padStart(2, "0")}T00:00:00Z`,
      id: String(i + 1),
    }));
    const meta = buildPaginationMeta(items, 10);
    expect(meta.hasMore).toBe(true);
    expect(meta.nextCursor).toBeTruthy();
  });
});
