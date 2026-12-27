export interface PaginationMeta {
  nextCursor: string | null;
  hasMore: boolean;
}

const DEFAULT_LIMIT = 50;
/** The tree, statistics and maps load a whole family at once. */
const MAX_LIMIT = 10_000;

/**
 * Reads `limit` and `cursor`. The cursor is opaque to clients and holds a
 * position, so it works for every sort order, empty values included. Sort by
 * `id` last to keep pages from overlapping.
 */
export function parsePagination(params: { cursor?: string | null; limit?: string | number | null }): {
  limit: number;
  offset: number;
} {
  const wanted = Math.trunc(Number(params.limit ?? DEFAULT_LIMIT));
  const limit = Math.min(Math.max(wanted || DEFAULT_LIMIT, 1), MAX_LIMIT);
  const position = /^offset:(\d{1,9})$/.exec(Buffer.from(params.cursor ?? "", "base64").toString("utf-8"));
  return { limit, offset: position ? Number(position[1]) : 0 };
}

/** Cuts the extra row that was read to find out whether there is another page. */
export function toPage<T>(rows: T[], { limit, offset }: { limit: number; offset: number }): {
  data: T[];
  pagination: PaginationMeta;
} {
  const hasMore = rows.length > limit;
  return {
    data: hasMore ? rows.slice(0, limit) : rows,
    pagination: {
      hasMore,
      nextCursor: hasMore ? Buffer.from(`offset:${offset + limit}`).toString("base64") : null,
    },
  };
}
