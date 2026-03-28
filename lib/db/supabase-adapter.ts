// lib/db/supabase-adapter.ts
/* eslint-disable @typescript-eslint/no-explicit-any */

import { createApiSupabaseClient } from "@/utils/supabase/api";
import type {
  DatabaseAdapter,
  QueryBuilder,
  InsertBuilder,
  UpdateBuilder,
  DeleteBuilder,
  QueryResult,
  SingleResult,
} from "./types";

/**
 * Wraps a Supabase chainable query object into our QueryBuilder interface.
 * Every method delegates directly to the underlying Supabase chain.
 */
function wrapQueryBuilder(chain: any): QueryBuilder {
  const builder: QueryBuilder = {
    select(columns: string, options?: { count?: "exact" | "planned" | "estimated"; head?: boolean }) {
      return wrapQueryBuilder(
        options ? chain.select(columns, options) : chain.select(columns)
      );
    },
    eq(column: string, value: any) {
      return wrapQueryBuilder(chain.eq(column, value));
    },
    neq(column: string, value: any) {
      return wrapQueryBuilder(chain.neq(column, value));
    },
    gt(column: string, value: any) {
      return wrapQueryBuilder(chain.gt(column, value));
    },
    gte(column: string, value: any) {
      return wrapQueryBuilder(chain.gte(column, value));
    },
    lt(column: string, value: any) {
      return wrapQueryBuilder(chain.lt(column, value));
    },
    lte(column: string, value: any) {
      return wrapQueryBuilder(chain.lte(column, value));
    },
    like(column: string, pattern: string) {
      return wrapQueryBuilder(chain.like(column, pattern));
    },
    ilike(column: string, pattern: string) {
      return wrapQueryBuilder(chain.ilike(column, pattern));
    },
    in(column: string, values: any[]) {
      return wrapQueryBuilder(chain.in(column, values));
    },
    is(column: string, value: null | boolean) {
      return wrapQueryBuilder(chain.is(column, value));
    },
    not(column: string, operator: string, value: any) {
      return wrapQueryBuilder(chain.not(column, operator, value));
    },
    or(filters: string) {
      return wrapQueryBuilder(chain.or(filters));
    },
    order(column: string, options?: { ascending?: boolean }) {
      return wrapQueryBuilder(chain.order(column, options));
    },
    limit(count: number) {
      return wrapQueryBuilder(chain.limit(count));
    },
    range(from: number, to: number) {
      return wrapQueryBuilder(chain.range(from, to));
    },
    async single(): Promise<SingleResult> {
      const { data, error } = await chain.single();
      return { data, error: error?.message };
    },
    async maybeSingle(): Promise<SingleResult> {
      const { data, error } = await chain.maybeSingle();
      return { data, error: error?.message };
    },
    async execute(): Promise<QueryResult> {
      const { data, error, count } = await chain;
      return { data: data ?? [], error: error?.message, count: count ?? undefined };
    },
  };
  return builder;
}

/**
 * Wraps a Supabase insert/upsert chain into our InsertBuilder interface.
 */
function wrapInsertBuilder(chain: any): InsertBuilder {
  const builder: InsertBuilder = {
    select(columns?: string) {
      return wrapInsertBuilder(chain.select(columns));
    },
    async single(): Promise<SingleResult> {
      const { data, error } = await chain.single();
      return { data, error: error?.message };
    },
    async execute(): Promise<QueryResult> {
      const { data, error } = await chain;
      return { data: data ?? [], error: error?.message };
    },
  };
  return builder;
}

/**
 * Wraps a Supabase update chain into our UpdateBuilder interface.
 */
function wrapUpdateBuilder(chain: any): UpdateBuilder {
  const builder: UpdateBuilder = {
    eq(column: string, value: any) {
      return wrapUpdateBuilder(chain.eq(column, value));
    },
    neq(column: string, value: any) {
      return wrapUpdateBuilder(chain.neq(column, value));
    },
    gt(column: string, value: any) {
      return wrapUpdateBuilder(chain.gt(column, value));
    },
    gte(column: string, value: any) {
      return wrapUpdateBuilder(chain.gte(column, value));
    },
    lt(column: string, value: any) {
      return wrapUpdateBuilder(chain.lt(column, value));
    },
    lte(column: string, value: any) {
      return wrapUpdateBuilder(chain.lte(column, value));
    },
    select(columns?: string) {
      return wrapUpdateBuilder(chain.select(columns));
    },
    async single(): Promise<SingleResult> {
      const { data, error } = await chain.single();
      return { data, error: error?.message };
    },
    async maybeSingle(): Promise<SingleResult> {
      const { data, error } = await chain.maybeSingle();
      return { data, error: error?.message };
    },
    async execute(): Promise<QueryResult> {
      const { data, error } = await chain;
      return { data: data ?? [], error: error?.message };
    },
  };
  return builder;
}

/**
 * Wraps a Supabase delete chain into our DeleteBuilder interface.
 */
function wrapDeleteBuilder(chain: any): DeleteBuilder {
  const builder: DeleteBuilder = {
    eq(column: string, value: any) {
      return wrapDeleteBuilder(chain.eq(column, value));
    },
    neq(column: string, value: any) {
      return wrapDeleteBuilder(chain.neq(column, value));
    },
    async execute(): Promise<QueryResult> {
      const { data, error } = await chain;
      return { data: data ?? [], error: error?.message };
    },
  };
  return builder;
}

/**
 * SupabaseAdapter implements DatabaseAdapter by delegating all calls
 * to the real Supabase JS client. Zero behavior change — pure pass-through.
 */
export class SupabaseAdapter implements DatabaseAdapter {
  private client: ReturnType<typeof createApiSupabaseClient>;

  constructor() {
    this.client = createApiSupabaseClient();
  }

  from(table: string) {
    const supabaseTable = this.client.from(table);
    return {
      select(columns?: string, options?: { count?: "exact" | "planned" | "estimated"; head?: boolean }): QueryBuilder {
        return wrapQueryBuilder(
          options ? supabaseTable.select(columns, options) : supabaseTable.select(columns)
        );
      },
      insert(data: Record<string, any> | Record<string, any>[]): InsertBuilder {
        return wrapInsertBuilder(supabaseTable.insert(data));
      },
      update(data: Record<string, any>): UpdateBuilder {
        return wrapUpdateBuilder(supabaseTable.update(data));
      },
      delete(): DeleteBuilder {
        return wrapDeleteBuilder(supabaseTable.delete());
      },
      upsert(
        data: Record<string, any> | Record<string, any>[],
        options?: { onConflict: string }
      ): InsertBuilder {
        return wrapInsertBuilder(supabaseTable.upsert(data, options));
      },
    };
  }

  async rpc(
    fnName: string,
    params?: Record<string, any>
  ): Promise<SingleResult> {
    const { data, error } = await this.client.rpc(fnName, params);
    return { data, error: error?.message };
  }
}
