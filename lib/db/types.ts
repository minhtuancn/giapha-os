// lib/db/types.ts
 

export interface QueryResult<T = any> {
  data: T[];
  error?: string;
  count?: number | null;
}

export interface SingleResult<T = any> {
  data: T | null;
  error?: string;
}

export type FilterOperator =
  | "eq" | "neq" | "gt" | "gte" | "lt" | "lte"
  | "like" | "ilike" | "in" | "is";

export interface Filter {
  column: string;
  operator: FilterOperator;
  value: any;
}

export interface QueryOptions {
  select?: string;
  filters?: Filter[];
  order?: { column: string; ascending?: boolean };
  limit?: number;
  offset?: number;
}

export interface QueryBuilder<T = any> {
  select(columns: string, options?: { count?: "exact" | "planned" | "estimated"; head?: boolean }): QueryBuilder<T>;
  eq(column: string, value: any): QueryBuilder<T>;
  neq(column: string, value: any): QueryBuilder<T>;
  gt(column: string, value: any): QueryBuilder<T>;
  gte(column: string, value: any): QueryBuilder<T>;
  lt(column: string, value: any): QueryBuilder<T>;
  lte(column: string, value: any): QueryBuilder<T>;
  like(column: string, pattern: string): QueryBuilder<T>;
  ilike(column: string, pattern: string): QueryBuilder<T>;
  in(column: string, values: any[]): QueryBuilder<T>;
  is(column: string, value: null | boolean): QueryBuilder<T>;
  not(column: string, operator: string, value: any): QueryBuilder<T>;
  or(filters: string): QueryBuilder<T>;
  order(column: string, options?: { ascending?: boolean; nullsFirst?: boolean }): QueryBuilder<T>;
  limit(count: number): QueryBuilder<T>;
  range(from: number, to: number): QueryBuilder<T>;
  single(): Promise<SingleResult<T>>;
  maybeSingle(): Promise<SingleResult<T>>;
  execute(): Promise<QueryResult<T>>;
}

export interface InsertBuilder<T = any> {
  select(columns?: string): InsertBuilder<T>;
  single(): Promise<SingleResult<T>>;
  execute(): Promise<QueryResult<T>>;
}

export interface UpdateBuilder<T = any> {
  eq(column: string, value: any): UpdateBuilder<T>;
  neq(column: string, value: any): UpdateBuilder<T>;
  in(column: string, values: any[]): UpdateBuilder<T>;
  gt(column: string, value: any): UpdateBuilder<T>;
  gte(column: string, value: any): UpdateBuilder<T>;
  lt(column: string, value: any): UpdateBuilder<T>;
  lte(column: string, value: any): UpdateBuilder<T>;
  select(columns?: string): UpdateBuilder<T>;
  single(): Promise<SingleResult<T>>;
  maybeSingle(): Promise<SingleResult<T>>;
  execute(): Promise<QueryResult<T>>;
}

export interface DeleteBuilder<T = any> {
  eq(column: string, value: any): DeleteBuilder<T>;
  neq(column: string, value: any): DeleteBuilder<T>;
  in(column: string, values: any[]): DeleteBuilder<T>;
  execute(): Promise<QueryResult<T>>;
}

export interface DatabaseAdapter {
  transaction<T>(callback: (db: DatabaseAdapter) => Promise<T>): Promise<T>;
  from(table: string): {
    select(columns?: string, options?: { count?: "exact" | "planned" | "estimated"; head?: boolean }): QueryBuilder;
    insert(data: Record<string, any> | Record<string, any>[]): InsertBuilder;
    update(data: Record<string, any>): UpdateBuilder;
    delete(): DeleteBuilder;
    upsert(
      data: Record<string, any> | Record<string, any>[],
      options?: { onConflict: string }
    ): InsertBuilder;
  };
  rpc(
    fnName: string,
    params?: Record<string, any>
  ): Promise<SingleResult>;
}

/**
 * True when a write failed because its row, or a row it points to, does not
 * exist in the caller's family. Answer 404: whether it exists elsewhere is not
 * the caller's business.
 */
export function isMissingRowError(error: string | undefined | null): boolean {
  return /required but not found|belongs to another family/.test(error ?? "");
}
