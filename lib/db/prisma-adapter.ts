// lib/db/prisma-adapter.ts
 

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
 * Maps DB table names (snake_case plural) to Prisma model accessor names
 * (camelCase, as they appear on the PrismaClient instance).
 */
const TABLE_TO_MODEL: Record<string, string> = {
  accounts: "account",
  activity_feed: "activityFeed",
  ai_configs: "aiConfig",
  ai_usage_events: "aiUsageEvent",
  announcements: "announcement",
  audit_log: "auditLog",
  auth_sessions: "authSession",
  auth_users: "authUser",
  bot_conversations: "botConversation",
  branch_bots: "branchBot",
  branches: "branch",
  custom_events: "customEvent",
  families: "family",
  family_event_attendees: "familyEventAttendee",
  family_event_photos: "familyEventPhoto",
  family_events: "familyEvent",
  family_links: "familyLink",
  family_members: "familyMember",
  family_public_profiles: "familyPublicProfile",
  cemeteries: "cemetery",
  family_news: "familyNews",
  family_settings: "familySettings",
  gallery_albums: "galleryAlbum",
  gallery_items: "galleryItem",
  grave_events: "graveEvent",
  grave_photos: "gravePhoto",
  grave_records: "graveRecord",
  grave_tributes: "graveTribute",
  invitations: "invitation",
  kinship_terms: "kinshipTerm",
  login_attempts: "loginAttempt",
  notification_log: "notificationLog",
  notification_settings: "notificationSettings",
  notification_tokens: "notificationToken",
  notifications: "notification",
  groups: "socialGroup",
  group_members: "groupMember",
  posts: "post",
  post_reactions: "postReaction",
  post_comments: "postComment",
  post_reports: "postReport",
  ocr_configs: "ocrConfig",
  password_reset_tokens: "passwordResetToken",
  person_details_private: "personDetailsPrivate",
  person_photos: "personPhoto",
  person_verifications: "personVerification",
  persons: "person",
  profiles: "profile",
  provinces: "province",
  refresh_tokens: "refreshToken",
  relationships: "relationship",
  reminder_logs: "reminderLog",
  stories: "story",
  story_comments: "storyComment",
  subscriptions: "subscription",
  sync_logs: "syncLog",
  system_settings: "systemSettings",
  tuvi_charts: "tuviChart",
  user_preferences: "userPreferences",
  user_favorites: "userFavorite",
  wards: "ward",
  webauthn_credentials: "webauthnCredential",
  webhook_deliveries: "webhookDelivery",
  webhooks: "webhook",
};

function getModel(client: any, table: string): any {
  const modelName = TABLE_TO_MODEL[table];
  if (!modelName) {
    throw new Error(`PrismaAdapter: unknown table "${table}". Add it to TABLE_TO_MODEL.`);
  }
  const model = client[modelName];
  if (!model) {
    throw new Error(`PrismaAdapter: Prisma model "${modelName}" not found on client.`);
  }
  return model;
}

// ---------------------------------------------------------------------------
// Helpers to convert legacy filter strings into Prisma where clauses
// ---------------------------------------------------------------------------

/**
 * Strip ilike wildcards (%) and return the bare value.
 * Prisma `contains` with mode: 'insensitive' handles the matching.
 */
function stripWildcards(pattern: string): string {
  return pattern.replace(/^%|%$/g, "");
}

/**
 * Parse a legacy `.or()` filter string into a Prisma `OR` array.
 *
 * Example input: "person_a.eq.abc,person_b.eq.abc"
 * Output:        [{ person_a: "abc" }, { person_b: "abc" }]
 *
 * Supported operators: eq, neq, gt, gte, lt, lte, like, ilike, is, in
 */

/**
 * Convert known snake_case DB columns to their camelCase Prisma field name.
 * Only columns that Prisma maps via @map (timestamps, *_id FK columns) need
 * this; ordinary snake_case fields like Person.full_name keep their name.
 */
// Ordinary snake_case fields that keep their name in Prisma (no @map):
// e.g. Person.full_name, birth_year, avatar_url... These must NOT be converted.
const PLAIN_FIELDS = new Set([
  'full_name', 'birth_year', 'birth_month', 'birth_day', 'death_year',
  'death_month', 'death_day', 'lunar_birth_year', 'lunar_birth_month',
  'lunar_birth_day', 'lunar_death_year', 'lunar_death_month',
  'lunar_death_day', 'lunar_birth_is_leap_month', 'lunar_death_is_leap_month',
  'is_in_law', 'is_deceased', 'is_public', 'is_prepared', 'is_pinned',
  'is_active', 'is_primary', 'place_of_birth', 'current_residence',
  'avatar_url', 'panorama_url', 'other_names', 'birth_name', 'common_name',
  'saint_name', 'religious_title', 'civil_title', 'career_description',
  'occupation_detail', 'education_level', 'school_name', 'last_words',
  'social_links', 'person_id', 'branch_id', 'root_person_id',
  'caretaker_person_id', 'branch_head_person_id', 'cemetery_name',
  'cemetery_address', 'cause_of_death', 'epitaph', 'headstone_text',
  'grave_size', 'grave_shape', 'storage_path', 'mime_type', 'file_size',
  'event_date', 'event_lunar_day', 'event_lunar_month', 'event_lunar_year',
  'event_lunar_is_leap', 'conducted_by', 'notes', 'gps_lat', 'gps_lng',
  'marriage_start_year', 'marriage_end_year', 'marriage_order',
  'birth_order', 'display_order', 'sort_order', 'setting_key', 'setting_value',
  'member_id', 'grave_id', 'photo_id', 'family_id', 'user_id', 'author_id',
  'group_id', 'name', 'description', 'content', 'role', 'created_by',
  'created_at', 'updated_at', 'sent_at', 'scheduled_date', 'deleted_at',
]);
function toCamelField(column: string): string {
  if (!column.includes('_')) return column;
  // Keep known plain snake_case fields as-is (they are NOT @map'd in Prisma)
  if (PLAIN_FIELDS.has(column)) return column;
  // Everything else (created_at, updated_at, *_id FKs that ARE @map'd) → camelCase
  return column.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
}

function parseOrFilter(filterString: string): Record<string, any>[] {
  // Split on commas that separate conditions (column.op.value)
  // We need to be careful with values that might contain commas (e.g., in() lists)
  const parts = filterString.split(",");
  const merged: string[] = [];

  for (const part of parts) {
    // Check if this looks like a new condition (has column.operator pattern at start)
    if (/^[a-zA-Z_][a-zA-Z0-9_]*\.(eq|neq|gt|gte|lt|lte|like|ilike|is|in)\./.test(part)) {
      merged.push(part);
    } else if (merged.length > 0) {
      // Continuation of previous value (e.g., in list)
      merged[merged.length - 1] += "," + part;
    }
  }

  const conditions: Record<string, any>[] = [];
  for (const segment of merged) {
    const dotIdx = segment.indexOf(".");
    const column = segment.substring(0, dotIdx);
    const rest = segment.substring(dotIdx + 1);
    const opIdx = rest.indexOf(".");
    const operator = rest.substring(0, opIdx);
    const rawValue = rest.substring(opIdx + 1);

    conditions.push(buildPrismaCondition(column, operator, rawValue));
  }

  return conditions;
}

function buildPrismaCondition(column: string, operator: string, rawValue: string): Record<string, any> {
  switch (operator) {
    case "eq":
      return { [column]: rawValue };
    case "neq":
      return { [column]: { not: rawValue } };
    case "gt":
      return { [column]: { gt: rawValue } };
    case "gte":
      return { [column]: { gte: rawValue } };
    case "lt":
      return { [column]: { lt: rawValue } };
    case "lte":
      return { [column]: { lte: rawValue } };
    case "like":
      return { [column]: { contains: stripWildcards(rawValue) } };
    case "ilike":
      return { [column]: { contains: stripWildcards(rawValue), mode: "insensitive" } };
    case "is": {
      const val = rawValue === "null" ? null : rawValue === "true";
      return { [column]: val };
    }
    case "in": {
      // value looks like "(a,b,c)"
      const inner = rawValue.replace(/^\(|\)$/g, "");
      return { [column]: { in: inner.split(",") } };
    }
    default:
      return { [column]: rawValue };
  }
}

// ---------------------------------------------------------------------------
// Parse select columns — returns Prisma `select` object or undefined for "*"
// ---------------------------------------------------------------------------

function parseSelect(columns: string): Record<string, true> | undefined {
  if (!columns) return undefined;
  const result: Record<string, true> = {};
  for (const col of columns.split(",")) {
    const trimmed = col.trim();
    if (!trimmed) continue;
    // A bare "*" (optionally followed by PostgREST-style relation includes
    // like "author:profiles(...)") means "select all base columns". Prisma
    // has no literal "*" field, so fall back to selecting everything.
    // Relation includes are not supported by this adapter.
    if (trimmed === "*") return undefined;
    result[trimmed] = true;
  }
  return Object.keys(result).length ? result : undefined;
}

// ---------------------------------------------------------------------------
// PrismaQueryBuilder
// ---------------------------------------------------------------------------

function createQueryBuilder(client: any, table: string): QueryBuilder {
  const state = {
    table,
    selectColumns: undefined as Record<string, true> | undefined,
    where: {} as Record<string, any>,
    orConditions: [] as Record<string, any>[],
    notConditions: [] as Record<string, any>[],
    orderBy: undefined as Record<string, string> | undefined,
    limitCount: undefined as number | undefined,
    offsetCount: undefined as number | undefined,
    countMode: undefined as string | undefined,
    headMode: false,
  };

  const builder: QueryBuilder = {
    select(columns: string, options?: { count?: string; head?: boolean }) {
      state.selectColumns = parseSelect(columns);
      if (options?.count) state.countMode = options.count;
      if (options?.head) state.headMode = true;
      return builder;
    },
    eq(column: string, value: any) {
      state.where[column] = value;
      return builder;
    },
    neq(column: string, value: any) {
      state.where[column] = { not: value };
      return builder;
    },
    gt(column: string, value: any) {
      state.where[column] = { gt: value };
      return builder;
    },
    gte(column: string, value: any) {
      state.where[column] = { gte: value };
      return builder;
    },
    lt(column: string, value: any) {
      state.where[column] = { lt: value };
      return builder;
    },
    lte(column: string, value: any) {
      state.where[column] = { lte: value };
      return builder;
    },
    like(column: string, pattern: string) {
      state.where[column] = { contains: stripWildcards(pattern) };
      return builder;
    },
    ilike(column: string, pattern: string) {
      state.where[column] = { contains: stripWildcards(pattern), mode: "insensitive" };
      return builder;
    },
    in(column: string, values: any[]) {
      state.where[column] = { in: values };
      return builder;
    },
    is(column: string, value: null | boolean) {
      state.where[column] = value;
      return builder;
    },
    not(column: string, operator: string, value: any) {
      // .not("id", "in", ["a","b"]) → NOT: { id: { in: [...] } }
      let condition: Record<string, any>;
      if (operator === "in") {
        condition = { [column]: { in: value } };
      } else if (operator === "eq") {
        condition = { [column]: value };
      } else {
        condition = { [column]: { [operator]: value } };
      }
      state.notConditions.push(condition);
      return builder;
    },
    or(filters: string) {
      state.orConditions = parseOrFilter(filters);
      return builder;
    },
    order(column: string, options?: { ascending?: boolean; nullsFirst?: boolean }) {
      const direction = options?.ascending === false ? "desc" : "asc";
      state.orderBy = { [toCamelField(column)]: direction };
      return builder;
    },
    limit(count: number) {
      state.limitCount = count;
      return builder;
    },
    range(from: number, to: number) {
      state.offsetCount = from;
      state.limitCount = to - from + 1;
      return builder;
    },
    async single(): Promise<SingleResult> {
      try {
        const model = getModel(client, state.table);
        const where = buildFinalWhere(state);
        const args: any = { where };
        if (state.selectColumns) args.select = state.selectColumns;
        const data = await model.findFirst(args);
        if (!data) return { data: null, error: "No rows found" };
        return { data, error: undefined };
      } catch (e: any) {
        return { data: null, error: e.message };
      }
    },
    async maybeSingle(): Promise<SingleResult> {
      try {
        const model = getModel(client, state.table);
        const where = buildFinalWhere(state);
        const args: any = { where };
        if (state.selectColumns) args.select = state.selectColumns;
        const data = await model.findFirst(args);
        return { data: data ?? null, error: undefined };
      } catch (e: any) {
        return { data: null, error: e.message };
      }
    },
    async execute(): Promise<QueryResult> {
      try {
        const model = getModel(client, state.table);
        const where = buildFinalWhere(state);
        const args: any = { where };
        if (state.selectColumns) args.select = state.selectColumns;
        if (state.orderBy) args.orderBy = state.orderBy;
        if (state.limitCount !== undefined) args.take = state.limitCount;
        if (state.offsetCount !== undefined) args.skip = state.offsetCount;

        if (state.headMode && state.countMode) {
          const count = await model.count({ where });
          return { data: [], count, error: undefined };
        }

        const data = await model.findMany(args);
        let count: number | undefined;
        if (state.countMode) {
          count = await model.count({ where });
        }
        return { data, error: undefined, count };
      } catch (e: any) {
        return { data: [], error: e.message };
      }
    },
  };

  return builder;
}

function buildFinalWhere(state: {
  where: Record<string, any>;
  orConditions: Record<string, any>[];
  notConditions: Record<string, any>[];
}): Record<string, any> {
  const where: Record<string, any> = { ...state.where };

  if (state.orConditions.length > 0) {
    where.OR = state.orConditions;
  }
  if (state.notConditions.length > 0) {
    where.NOT = state.notConditions.length === 1 ? state.notConditions[0] : state.notConditions;
  }
  return where;
}

// ---------------------------------------------------------------------------
// PrismaInsertBuilder
// ---------------------------------------------------------------------------

function createInsertBuilder(client: any, table: string, data: Record<string, any> | Record<string, any>[], isUpsert = false, onConflict?: string): InsertBuilder {
  let selectColumns: Record<string, true> | undefined;

  const builder: InsertBuilder = {
    select(columns?: string) {
      selectColumns = columns ? parseSelect(columns) : undefined;
      return builder;
    },
    async single(): Promise<SingleResult> {
      try {
        const model = getModel(client, table);
        const record = Array.isArray(data) ? data[0] : data;

        let result: any;
        if (isUpsert) {
          const conflictFields = onConflict ? onConflict.split(",").map((s) => s.trim()) : ["id"];
          const whereKey = conflictFields.length === 1
            ? { [conflictFields[0]]: record[conflictFields[0]] }
            : Object.fromEntries(conflictFields.map((f) => [f, record[f]]));
          result = await model.upsert({
            where: whereKey,
            create: record,
            update: record,
            ...(selectColumns ? { select: selectColumns } : {}),
          });
        } else {
          result = await model.create({
            data: record,
            ...(selectColumns ? { select: selectColumns } : {}),
          });
        }
        return { data: result, error: undefined };
      } catch (e: any) {
        return { data: null, error: e.message };
      }
    },
    async execute(): Promise<QueryResult> {
      try {
        const model = getModel(client, table);
        if (isUpsert) {
          // Upsert each record individually (Prisma has no bulk upsert)
          const records = Array.isArray(data) ? data : [data];
          const conflictFields = onConflict ? onConflict.split(",").map((s) => s.trim()) : ["id"];
          const results = await Promise.all(
            records.map((record) => {
              const whereKey = conflictFields.length === 1
                ? { [conflictFields[0]]: record[conflictFields[0]] }
                : Object.fromEntries(conflictFields.map((f) => [f, record[f]]));
              return model.upsert({
                where: whereKey,
                create: record,
                update: record,
                ...(selectColumns ? { select: selectColumns } : {}),
              });
            })
          );
          return { data: results, error: undefined };
        }

        if (Array.isArray(data)) {
          // Prisma createMany doesn't return records, so use individual creates
          const results = await Promise.all(
            data.map((record) =>
              model.create({
                data: record,
                ...(selectColumns ? { select: selectColumns } : {}),
              })
            )
          );
          return { data: results, error: undefined };
        }

        const result = await model.create({
          data,
          ...(selectColumns ? { select: selectColumns } : {}),
        });
        return { data: [result], error: undefined };
      } catch (e: any) {
        return { data: [], error: e.message };
      }
    },
  };

  return builder;
}

// ---------------------------------------------------------------------------
// PrismaUpdateBuilder
// ---------------------------------------------------------------------------

function createUpdateBuilder(client: any, table: string, data: Record<string, any>): UpdateBuilder {
  const where: Record<string, any> = {};
  let selectColumns: Record<string, true> | undefined;

  const builder: UpdateBuilder = {
    eq(column: string, value: any) {
      where[column] = value;
      return builder;
    },
    neq(column: string, value: any) {
      where[column] = { not: value };
      return builder;
    },
    in(column: string, values: any[]) {
      where[column] = { in: values };
      return builder;
    },
    gt(column: string, value: any) {
      where[column] = { gt: value };
      return builder;
    },
    gte(column: string, value: any) {
      where[column] = { gte: value };
      return builder;
    },
    lt(column: string, value: any) {
      where[column] = { lt: value };
      return builder;
    },
    lte(column: string, value: any) {
      where[column] = { lte: value };
      return builder;
    },
    select(columns?: string) {
      selectColumns = columns ? parseSelect(columns) : undefined;
      return builder;
    },
    async single(): Promise<SingleResult> {
      try {
        const model = getModel(client, table);
        const result = await model.update({
          where,
          data,
          ...(selectColumns ? { select: selectColumns } : {}),
        });
        return { data: result, error: undefined };
      } catch (e: any) {
        return { data: null, error: e.message };
      }
    },
    async maybeSingle(): Promise<SingleResult> {
      try {
        const model = getModel(client, table);
        const result = await model.update({
          where,
          data,
          ...(selectColumns ? { select: selectColumns } : {}),
        });
        return { data: result ?? null, error: undefined };
      } catch (e: any) {
        return { data: null, error: e.message };
      }
    },
    async execute(): Promise<QueryResult> {
      try {
        const model = getModel(client, table);
        if (hasUniqueSelector(table, where) && !hasNestedCondition(Object.values(where)[0])) {
          const result = await model.update({
            where,
            data,
            ...(selectColumns ? { select: selectColumns } : {}),
          });
          return { data: [result], error: undefined };
        }
        const { count } = await model.updateMany({ where, data });
        return { data: [], error: undefined, count };
      } catch (e: any) {
        return { data: [], error: e.message };
      }
    },
  };

  return builder;
}

function hasNestedCondition(value: any): boolean {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

const UNIQUE_FILTER_FIELDS: Record<string, Set<string>> = {
  profiles: new Set(["id"]),
  user_preferences: new Set(["user_id"]),
  grave_records: new Set(["id", "person_id"]),
  family_settings: new Set(["id", "setting_key"]),
  auth_users: new Set(["id", "email"]),
  password_reset_tokens: new Set(["id", "token_hash"]),
};

function hasUniqueSelector(table: string, where: Record<string, any>): boolean {
  const keys = Object.keys(where);
  // Nested conditions (e.g. id: { in: [...] }) never select a single row.
  if (keys.length === 0 || Object.values(where).some(hasNestedCondition)) return false;
  // The where may carry extra scalar filters (e.g. tenant family_id) alongside
  // a unique key — Prisma accepts those on update/delete as long as a unique
  // field is present.
  return keys.includes("id") || keys.some((k) => UNIQUE_FILTER_FIELDS[table]?.has(k) === true);
}

// ---------------------------------------------------------------------------
// PrismaDeleteBuilder
// ---------------------------------------------------------------------------

function createDeleteBuilder(client: any, table: string): DeleteBuilder {
  const where: Record<string, any> = {};

  const builder: DeleteBuilder = {
    eq(column: string, value: any) {
      where[column] = value;
      return builder;
    },
    neq(column: string, value: any) {
      where[column] = { not: value };
      return builder;
    },
    in(column: string, values: any[]) {
      where[column] = { in: values };
      return builder;
    },
    async execute(): Promise<QueryResult> {
      try {
        const model = getModel(client, table);
        if (hasUniqueSelector(table, where) && !hasNestedCondition(Object.values(where)[0])) {
          const result = await model.delete({
            where,
          });
          return { data: [result], error: undefined };
        }
        const { count } = await model.deleteMany({ where });
        return { data: [], error: undefined, count };
      } catch (e: any) {
        return { data: [], error: e.message };
      }
    },
  };

  return builder;
}

// ---------------------------------------------------------------------------
// PrismaAdapter
// ---------------------------------------------------------------------------

/**
 * PrismaAdapter implements DatabaseAdapter by translating the fluent query
 * query builder chain into Prisma client calls.
 *
 * Accepts an optional Prisma client instance for dependency injection (testing).
 * When none is provided, lazily loads the singleton from `./prisma-client`.
 */
export class PrismaAdapter implements DatabaseAdapter {
  private client: any;
  private tenantId?: string;

  constructor(client?: any, tenantId?: string) {
    if (client) {
      this.client = client;
    }
    this.tenantId = tenantId;
  }

  async transaction<T>(callback: (db: DatabaseAdapter) => Promise<T>): Promise<T> {
    return this.getClient().$transaction(async (tx: any) => {
      return callback(new PrismaAdapter(tx, this.tenantId));
    });
  }

  private getClient(): any {
    if (!this.client) {
      // Lazy-load prisma-client at runtime only when PrismaAdapter is actually used.
      // We use eval("require") to prevent Next.js Turbopack from statically
      // tracing this dependency at build time, since @prisma/client may not
      // be installed when DB_PROVIDER !== "prisma".
      // This is a standard webpack/turbopack pattern for optional dependencies.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { PrismaClient } = require("@prisma/client");
      const globalForPrisma = globalThis as unknown as { __prisma: any };
      if (!globalForPrisma.__prisma) {
        globalForPrisma.__prisma = new PrismaClient();
      }
      this.client = globalForPrisma.__prisma;
    }
    return this.client;
  }

  from(table: string) {
    const client = this.getClient();
    const tenantId = this.tenantId;
    
    // Tables that require tenant isolation
    const TENANT_TABLES = [
      "persons", "branches", "relationships", "family_events", "grave_records", "stories", "person_verifications"
    ];
    
    const applyTenantSelect = (qb: QueryBuilder) => {
      if (tenantId && TENANT_TABLES.includes(table)) {
        return qb.eq("family_id", tenantId);
      }
      return qb;
    };
    
    const applyTenantInsert = (data: any) => {
      if (tenantId && TENANT_TABLES.includes(table)) {
        if (Array.isArray(data)) {
          return data.map(item => ({ ...item, family_id: item.family_id || tenantId }));
        }
        return { ...data, family_id: data.family_id || tenantId };
      }
      return data;
    };

    return {
      select(columns?: string, options?: { count?: "exact" | "planned" | "estimated"; head?: boolean }): QueryBuilder {
        const qb = createQueryBuilder(client, table);
        return applyTenantSelect(qb.select(columns ?? "*", options));
      },
      insert(data: Record<string, any> | Record<string, any>[]): InsertBuilder {
        return createInsertBuilder(client, table, applyTenantInsert(data));
      },
      update(data: Record<string, any>): UpdateBuilder {
        const builder = createUpdateBuilder(client, table, data);
        // Tenant-scope writes too: when operating inside a family context,
        // constrain updates to rows of that family (route-level .eq("id", ...)
        // merges into the same Prisma where clause).
        if (tenantId && TENANT_TABLES.includes(table)) {
          builder.eq("family_id", tenantId);
        }
        return builder;
      },
      delete(): DeleteBuilder {
        const builder = createDeleteBuilder(client, table);
        if (tenantId && TENANT_TABLES.includes(table)) {
          builder.eq("family_id", tenantId);
        }
        return builder;
      },
      upsert(
        data: Record<string, any> | Record<string, any>[],
        options?: { onConflict: string }
      ): InsertBuilder {
        return createInsertBuilder(client, table, applyTenantInsert(data), true, options?.onConflict);
      },
    };
  }

  async rpc(
    fnName: string,
    params?: Record<string, any>
  ): Promise<SingleResult> {
    try {
      const client = this.getClient();
      // Prisma doesn't have a direct RPC equivalent.
      // Use $queryRawUnsafe to call PostgreSQL functions.
      const paramEntries = params ? Object.entries(params) : [];
      const placeholders = paramEntries.map((_, i) => `$${i + 1}`).join(", ");
      const sql = placeholders
        ? `SELECT * FROM ${fnName}(${placeholders})`
        : `SELECT * FROM ${fnName}()`;
      const result = await client.$queryRawUnsafe(sql, ...paramEntries.map(([, v]) => v));
      const data = Array.isArray(result) ? result[0] ?? null : result;
      return { data, error: undefined };
    } catch (e: any) {
      return { data: null, error: e.message };
    }
  }
}
