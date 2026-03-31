import {
  groupByDay,
  groupByMonth,
  type TimestampRow,
} from "@/lib/analytics/grouping";

const timestamps: TimestampRow[] = [
  { created_at: "2026-03-28T08:00:00Z" },
  { created_at: "2026-03-28T20:00:00Z" },
  { created_at: "2026-03-29T10:00:00Z" },
  { created_at: "2026-03-30T00:00:00Z" },
  { created_at: "2026-03-30T23:59:59Z" },
];

describe("groupByDay", () => {
  it("groups timestamps into day buckets with correct counts", () => {
    const result = groupByDay(timestamps);
    expect(result).toEqual([
      { date: "2026-03-28", count: 2 },
      { date: "2026-03-29", count: 1 },
      { date: "2026-03-30", count: 2 },
    ]);
  });

  it("returns empty array for empty input", () => {
    expect(groupByDay([])).toEqual([]);
  });

  it("sorts chronologically", () => {
    const unsorted: TimestampRow[] = [
      { created_at: "2026-03-30T00:00:00Z" },
      { created_at: "2026-03-28T00:00:00Z" },
    ];
    const result = groupByDay(unsorted);
    expect(result[0].date).toBe("2026-03-28");
    expect(result[1].date).toBe("2026-03-30");
  });

  it("handles single entry", () => {
    const result = groupByDay([{ created_at: "2026-01-15T12:00:00Z" }]);
    expect(result).toEqual([{ date: "2026-01-15", count: 1 }]);
  });
});

describe("groupByMonth", () => {
  it("groups timestamps into month buckets with correct counts", () => {
    const data: TimestampRow[] = [
      { created_at: "2026-01-10T00:00:00Z" },
      { created_at: "2026-01-25T00:00:00Z" },
      { created_at: "2026-02-05T00:00:00Z" },
      { created_at: "2026-03-01T00:00:00Z" },
      { created_at: "2026-03-15T00:00:00Z" },
      { created_at: "2026-03-30T00:00:00Z" },
    ];
    const result = groupByMonth(data);
    expect(result).toEqual([
      { month: "2026-01", count: 2 },
      { month: "2026-02", count: 1 },
      { month: "2026-03", count: 3 },
    ]);
  });

  it("returns empty array for empty input", () => {
    expect(groupByMonth([])).toEqual([]);
  });

  it("sorts chronologically across year boundary", () => {
    const data: TimestampRow[] = [
      { created_at: "2026-03-01T00:00:00Z" },
      { created_at: "2025-12-01T00:00:00Z" },
      { created_at: "2026-01-01T00:00:00Z" },
    ];
    const result = groupByMonth(data);
    expect(result[0].month).toBe("2025-12");
    expect(result[1].month).toBe("2026-01");
    expect(result[2].month).toBe("2026-03");
  });
});
