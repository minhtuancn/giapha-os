export interface PaginationParams {
  cursor?: string;
  limit?: number;
}

export interface PaginationMeta {
  nextCursor: string | null;
  hasMore: boolean;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: PaginationMeta;
}

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;

export function parsePagination(params: PaginationParams): {
  limit: number;
  cursorCreatedAt: string | null;
  cursorId: string | null;
} {
  const limit = Math.min(Math.max(params.limit ?? DEFAULT_LIMIT, 1), MAX_LIMIT);

  if (!params.cursor) {
    return { limit, cursorCreatedAt: null, cursorId: null };
  }

  try {
    const decoded = Buffer.from(params.cursor, "base64").toString("utf-8");
    const separatorIndex = decoded.lastIndexOf("_");
    if (separatorIndex === -1) {
      return { limit, cursorCreatedAt: null, cursorId: null };
    }
    const cursorCreatedAt = decoded.slice(0, separatorIndex);
    const cursorId = decoded.slice(separatorIndex + 1);
    return { limit, cursorCreatedAt, cursorId };
  } catch {
    return { limit, cursorCreatedAt: null, cursorId: null };
  }
}

export function createCursor(item: { created_at?: string | null; id: string }): string | null {
  if (!item.created_at) return null;
  const raw = `${item.created_at}_${item.id}`;
  return Buffer.from(raw, "utf-8").toString("base64");
}

export function buildPaginationMeta<T extends { created_at?: string | null; id: string }>(
  items: T[],
  limit: number,
): PaginationMeta {
  const hasMore = items.length > limit;
  const data = hasMore ? items.slice(0, limit) : items;

  const nextCursor = data.length > 0
    ? createCursor(data[data.length - 1])
    : null;

  return {
    nextCursor: hasMore ? nextCursor : null,
    hasMore,
  };
}
