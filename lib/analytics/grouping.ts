// lib/analytics/grouping.ts

export interface TimestampRow {
  created_at: string;
}

export interface DayBucket {
  date: string;  // "YYYY-MM-DD"
  count: number;
}

export interface MonthBucket {
  month: string; // "YYYY-MM"
  count: number;
}

/**
 * Groups an array of timestamp rows by calendar day (UTC).
 * Returns buckets sorted chronologically.
 */
export function groupByDay(rows: TimestampRow[]): DayBucket[] {
  const map = new Map<string, number>();
  for (const row of rows) {
    const date = row.created_at.slice(0, 10); // "YYYY-MM-DD"
    map.set(date, (map.get(date) ?? 0) + 1);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, count]) => ({ date, count }));
}

/**
 * Groups an array of timestamp rows by calendar month (UTC).
 * Returns buckets sorted chronologically.
 */
export function groupByMonth(rows: TimestampRow[]): MonthBucket[] {
  const map = new Map<string, number>();
  for (const row of rows) {
    const month = row.created_at.slice(0, 7); // "YYYY-MM"
    map.set(month, (map.get(month) ?? 0) + 1);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, count]) => ({ month, count }));
}
