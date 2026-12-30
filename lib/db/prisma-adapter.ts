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
import {
  coerceValue,
  findField,
  getModelMeta,
  getModelMetaByType,
  toDbRow,
  toFieldName,
  toPrismaData,
  type ModelMeta,
} from "./model-metadata";
import { buildTenantWhere, findForeignParent, isTenantTable } from "./tenant-scope";

/**
 * Maps DB table names (snake_case plural) to Prisma model accessor names
 * (camelCase, as they appear on the PrismaClient instance).
 */
export const TABLE_TO_MODEL: Record<string, string> = {
  accounts: "account",
  activity_feed: "activityFeed",
  ai_configs: "aiConfig",
  ai_usage_events: "aiUsageEvent",
  announcements: "announcement",
  api_keys: "apiKey",
  assistant_conversations: "assistantConversation",
  assistant_memories: "assistantMemory",
  assistant_messages: "assistantMessage",
  audit_log: "auditLog",
  auth_sessions: "authSession",
  auth_users: "authUser",
  bot_conversations: "botConversation",
  branch_bots: "branchBot",
  branches: "branch",
  custom_events: "customEvent",
  families: "family",
  family_event_attendees: "familyEventAttendee",
  event_replies: "eventReply",
  family_event_photos: "familyEventPhoto",
  family_events: "familyEvent",
  family_links: "familyLink",
  family_members: "familyMember",
  family_public_profiles: "familyPublicProfile",
  cemeteries: "cemetery",
  cemetery_sites: "cemeterySite",
  site_graves: "siteGrave",
  site_photos: "sitePhoto",
  site_posts: "sitePost",
  site_proposals: "siteProposal",
  family_news: "familyNews",
  family_settings: "familySettings",
  gallery_albums: "galleryAlbum",
  gallery_items: "galleryItem",
  grave_events: "graveEvent",
  grave_photos: "gravePhoto",
  grave_records: "graveRecord",
  grave_tributes: "graveTribute",
  person_letters: "personLetter",
  care_workers: "careWorker",
  care_jobs: "careJob",
  care_reports: "careReport",
  invitations: "invitation",
  invitation_uses: "invitationUse",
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
  person_proposals: "personProposal",
  profiles: "profile",
  provinces: "province",
  refresh_tokens: "refreshToken",
  relationships: "relationship",
  reminder_logs: "reminderLog",
  stories: "story",
  story_comments: "storyComment",
  subscriptions: "subscription",
  payment_orders: "paymentOrder",
  sync_logs: "syncLog",
  system_settings: "systemSettings",
  tuvi_charts: "tuViChart",
  user_preferences: "userPreferences",
  user_favorites: "userFavorite",
  wards: "ward",
  webauthn_credentials: "webAuthnCredential",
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

function metaFor(table: string): ModelMeta | undefined {
  return getModelMeta(TABLE_TO_MODEL[table]);
}

export { metaFor as getModelMetaByTable };

/**
 * Callers often ignore the returned `error`, which used to hide broken
 * queries completely. Always leave a trace in the server log.
 */
function reportError(table: string, operation: string, e: any): string {
  // Prisma prints the whole query first; the reason is on the last line.
  const message = String(e?.message ?? e).trim().split("\n").pop() ?? "Unknown error";
  // P2002/P2025 (duplicate / not found) are normal control flow for callers.
  if (process.env.NODE_ENV !== "test" && e?.code !== "P2002" && e?.code !== "P2025") {
    console.error(`[db] ${operation} ${table} failed: ${message}`);
  }
  return message;
}

// ---------------------------------------------------------------------------
// Filters
// ---------------------------------------------------------------------------

/**
 * Strip ilike wildcards (%) and return the bare value.
 * Prisma `contains` with mode: 'insensitive' handles the matching.
 */
function stripWildcards(pattern: string): string {
  return pattern.replace(/^%|%$/g, "");
}

function buildCondition(operator: string, value: any): any {
  switch (operator) {
    case "neq":
      return { not: value };
    case "gt":
    case "gte":
    case "lt":
    case "lte":
    case "in":
      return { [operator]: value };
    case "like":
      return { contains: stripWildcards(value) };
    case "ilike":
      return { contains: stripWildcards(value), mode: "insensitive" };
    case "eq":
    case "is":
    default:
      return value;
  }
}

function isConditionObject(value: any): value is Record<string, any> {
  return value !== null && typeof value === "object" && !Array.isArray(value) && !(value instanceof Date);
}

/** Accumulates filters; several operators on one column are combined, not overwritten. */
class WhereState {
  readonly columns: Record<string, any> = {};
  readonly and: Record<string, any>[] = [];
  readonly or: Record<string, any>[][] = [];
  readonly not: Record<string, any>[] = [];

  constructor(private readonly meta: ModelMeta | undefined) {}

  condition(column: string, operator: string, value: any): Record<string, any> {
    const field = findField(this.meta, column);
    return { [field?.name ?? column]: buildCondition(operator, coerceValue(field, value)) };
  }

  add(column: string, operator: string, value: any): void {
    const [[name, next]] = Object.entries(this.condition(column, operator, value));
    if (!(name in this.columns)) {
      this.columns[name] = next;
      return;
    }
    const current = this.columns[name];
    const disjoint =
      isConditionObject(current) &&
      isConditionObject(next) &&
      Object.keys(next).every((key) => !(key in current));
    if (disjoint) this.columns[name] = { ...current, ...next };
    else this.and.push({ [name]: next });
  }

  build(tenantWhere?: Record<string, any>): Record<string, any> {
    const where: Record<string, any> = { ...this.columns };
    const and = [...this.and];
    if (this.or.length === 1) where.OR = this.or[0];
    else for (const group of this.or) and.push({ OR: group });
    if (this.not.length > 0) where.NOT = this.not.length === 1 ? this.not[0] : this.not;
    // Kept apart from caller filters so .eq("family_id", x) can never widen it.
    if (tenantWhere) and.push(tenantWhere);
    if (and.length > 0) where.AND = and;
    return where;
  }
}

/**
 * Parse a legacy `.or()` filter string into conditions.
 * "person_a.eq.abc,person_b.eq.abc" → [{ person_a: "abc" }, { person_b: "abc" }]
 */
function parseOrFilter(state: WhereState, filterString: string): Record<string, any>[] {
  const merged: string[] = [];
  for (const part of filterString.split(",")) {
    if (/^[a-zA-Z_][a-zA-Z0-9_]*\.(eq|neq|gt|gte|lt|lte|like|ilike|is|in)\./.test(part)) {
      merged.push(part);
    } else if (merged.length > 0) {
      // Continuation of the previous value (e.g. an in-list)
      merged[merged.length - 1] += "," + part;
    }
  }
  return merged.map((segment) => {
    const [, column, operator, raw] = /^([^.]+)\.([^.]+)\.([\s\S]*)$/.exec(segment) as RegExpExecArray;
    let value: any = raw;
    if (operator === "is") value = raw === "null" ? null : raw === "true";
    if (operator === "in") value = raw.replace(/^\(|\)$/g, "").split(",");
    return state.condition(column, operator, value);
  });
}

// ---------------------------------------------------------------------------
// Select columns, including PostgREST-style embeds: alias:table!hint(columns)
// ---------------------------------------------------------------------------

interface Embed {
  output: string;
  relation?: string;
  /** Embedded table; joined through `<alias>_id` when Prisma has no relation. */
  target: string;
  countOnly: boolean;
  parsed?: ParsedSelect;
}

interface ParsedSelect {
  /** Prisma select/include arguments for this level. */
  args: { select?: Record<string, any>; include?: Record<string, any> };
  meta?: ModelMeta;
  embeds: Embed[];
}

function splitTopLevel(columns: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const char of columns) {
    if (char === "(") depth++;
    if (char === ")") depth--;
    if (char === "," && depth === 0) {
      parts.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  parts.push(current.trim());
  return parts.filter(Boolean);
}

function parseSelect(meta: ModelMeta | undefined, columns?: string): ParsedSelect {
  const fields: Record<string, any> = {};
  const relations: Record<string, any> = {};
  const embeds: Embed[] = [];
  let all = !columns;

  for (const part of splitTopLevel(columns ?? "")) {
    if (part === "*") {
      all = true;
      continue;
    }
    const embed = /^(?:(\w+)\s*:\s*)?(\w+)(?:!(\w+))?(?:!\w+)?\s*\(([\s\S]*)\)$/.exec(part);
    if (!embed) {
      const column = part.split(":").pop()!.trim();
      fields[toFieldName(meta, column)] = true;
      continue;
    }
    const [, alias, target, hint, inner] = embed;
    const targetMeta = metaFor(target);
    const candidates = (meta?.fields ?? []).filter(
      (field) => field.kind === "object" && field.type === targetMeta?.name,
    );
    const relation =
      candidates.find((field) => field.relationName === hint) ??
      candidates.find((field) => field.name === alias || field.name === target) ??
      (candidates.length === 1 ? candidates[0] : undefined);
    const countOnly = inner.trim() === "count";
    const parsed = countOnly ? undefined : parseSelect(getModelMetaByType(relation?.type ?? "") ?? targetMeta, inner);
    embeds.push({ output: alias ?? target, relation: relation?.name, target, countOnly, parsed });
    if (relation) {
      if (countOnly) relations._count = { select: { ...relations._count?.select, [relation.name]: true } };
      else relations[relation.name] = Object.keys(parsed!.args).length > 0 ? parsed!.args : true;
    }
  }

  const hasRelations = Object.keys(relations).length > 0;
  let args: ParsedSelect["args"] = {};
  if (all) args = hasRelations ? { include: relations } : {};
  else if (hasRelations || Object.keys(fields).length > 0) args = { select: { ...fields, ...relations } };
  return { args, meta, embeds };
}

function shapeRow(parsed: ParsedSelect, row: any): any {
  if (row === null || row === undefined) return row;
  const result = toDbRow(parsed.meta, row);
  if (parsed.embeds.length === 0) return result;
  const shaped: Record<string, any> = { ...result };
  for (const embed of parsed.embeds) {
    if (!embed.relation) {
      shaped[embed.output] = embed.countOnly ? [{ count: 0 }] : null;
    } else if (embed.countOnly) {
      shaped[embed.output] = [{ count: row._count?.[embed.relation] ?? 0 }];
    } else {
      const value = row[embed.relation];
      if (embed.output !== embed.relation) delete shaped[embed.relation];
      shaped[embed.output] = Array.isArray(value)
        ? value.map((item) => shapeRow(embed.parsed!, item))
        : shapeRow(embed.parsed!, value ?? null);
    }
  }
  delete shaped._count;
  return shaped;
}

/**
 * Fills embeds that have no Prisma relation (posts, groups and their members),
 * joining on the naming convention: `author:profiles(...)` uses `author_id`,
 * `member_count:group_members(count)` uses `group_id` of the counted table.
 */
async function fillLooseEmbeds(
  client: any,
  table: string,
  parsed: ParsedSelect,
  rows: any[],
  scope: string[] | undefined,
): Promise<any[]> {
  for (const embed of parsed.embeds) {
    if (embed.relation || rows.length === 0) continue;
    const model = getModel(client, embed.target);
    const tenant = scope ? buildTenantWhere(embed.target, scope) : undefined;
    const inScope = (where: Record<string, any>) => (tenant ? { ...where, AND: [tenant] } : where);

    if (embed.countOnly) {
      const key = toFieldName(metaFor(embed.target), `${table.replace(/s$/, "")}_id`);
      const groups = await model.groupBy({
        by: [key],
        where: inScope({ [key]: { in: rows.map((row) => row.id) } }),
        _count: true,
      });
      const counts = new Map(groups.map((group: any) => [group[key], group._count]));
      for (const row of rows) row[embed.output] = [{ count: counts.get(row.id) ?? 0 }];
      continue;
    }

    const key = `${embed.output}_id`;
    const ids = [...new Set(rows.map((row) => row[key]).filter(Boolean))];
    if (ids.length === 0) continue;
    const args = embed.parsed!.args.select
      ? { select: { ...embed.parsed!.args.select, id: true } }
      : embed.parsed!.args;
    const found = await model.findMany({ where: inScope({ id: { in: ids } }), ...args });
    const byId = new Map(found.map((item: any) => [item.id, shapeRow(embed.parsed!, item)]));
    for (const row of rows) row[embed.output] = byId.get(row[key]) ?? null;
  }
  return rows;
}

// ---------------------------------------------------------------------------
// Query builder
// ---------------------------------------------------------------------------

function createQueryBuilder(client: any, table: string, scope?: string[]): QueryBuilder {
  const tenantWhere = scope ? buildTenantWhere(table, scope) : undefined;
  const meta = metaFor(table);
  const filters = new WhereState(meta);
  let parsed = parseSelect(meta);
  const orderBy: Record<string, string>[] = [];
  let take: number | undefined;
  let skip: number | undefined;
  let countRows = false;
  let headOnly = false;

  const add = (operator: string) => (column: string, value: any) => {
    filters.add(column, operator, value);
    return builder;
  };

  const orderArg = () => (orderBy.length === 1 ? orderBy[0] : orderBy);

  async function findOne(): Promise<any> {
    const args: any = { where: filters.build(tenantWhere), ...parsed.args };
    if (orderBy.length > 0) args.orderBy = orderArg();
    if (skip !== undefined) args.skip = skip;
    const row = await getModel(client, table).findFirst(args);
    if (!row) return null;
    const [shaped] = await fillLooseEmbeds(client, table, parsed, [shapeRow(parsed, row)], scope);
    return shaped;
  }

  const builder: QueryBuilder = {
    select(columns, options) {
      parsed = parseSelect(meta, columns);
      countRows = Boolean(options?.count);
      headOnly = Boolean(options?.head);
      return builder;
    },
    eq: add("eq"),
    neq: add("neq"),
    gt: add("gt"),
    gte: add("gte"),
    lt: add("lt"),
    lte: add("lte"),
    like: add("like"),
    ilike: add("ilike"),
    in: add("in"),
    is: add("is"),
    not(column, operator, value) {
      // .not("id", "in", ["a","b"]) → NOT: { id: { in: [...] } }
      filters.not.push(filters.condition(column, operator, value));
      return builder;
    },
    or(filterString) {
      filters.or.push(parseOrFilter(filters, filterString));
      return builder;
    },
    order(column, options) {
      orderBy.push({ [toFieldName(meta, column)]: options?.ascending === false ? "desc" : "asc" });
      return builder;
    },
    limit(count) {
      take = count;
      return builder;
    },
    range(from, to) {
      skip = from;
      take = to - from + 1;
      return builder;
    },
    async single(): Promise<SingleResult> {
      try {
        const data = await findOne();
        return data ? { data, error: undefined } : { data: null, error: "No rows found" };
      } catch (e: any) {
        return { data: null, error: reportError(table, "select", e) };
      }
    },
    async maybeSingle(): Promise<SingleResult> {
      try {
        return { data: await findOne(), error: undefined };
      } catch (e: any) {
        return { data: null, error: reportError(table, "select", e) };
      }
    },
    async execute(): Promise<QueryResult> {
      try {
        const model = getModel(client, table);
        const where = filters.build(tenantWhere);
        if (headOnly && countRows) {
          return { data: [], count: await model.count({ where }), error: undefined };
        }
        const args: any = { where, ...parsed.args };
        if (orderBy.length > 0) args.orderBy = orderArg();
        if (take !== undefined) args.take = take;
        if (skip !== undefined) args.skip = skip;
        const rows = await model.findMany(args);
        const count = countRows ? await model.count({ where }) : undefined;
        const data = rows
          ? await fillLooseEmbeds(client, table, parsed, rows.map((row: any) => shapeRow(parsed, row)), scope)
          : rows;
        return { data, error: undefined, count };
      } catch (e: any) {
        return { data: [], error: reportError(table, "select", e) };
      }
    },
  };

  return builder;
}

// ---------------------------------------------------------------------------
// Insert / upsert builder
// ---------------------------------------------------------------------------

/** Whether Prisma can address one row by these fields. Assumed so without metadata. */
function isUniqueKey(meta: ModelMeta | undefined, fields: string[]): boolean {
  if (!meta) return true;
  if (fields.length === 1) {
    const field = meta.fields.find(({ name }) => name === fields[0]);
    if (field?.isId || field?.isUnique) return true;
  }
  return [meta.primaryKey?.fields ?? [], ...(meta.uniqueFields ?? [])].some(
    (unique) => unique.length === fields.length && unique.every((name, i) => name === fields[i]),
  );
}

function createInsertBuilder(
  client: any,
  table: string,
  data: Record<string, any> | Record<string, any>[],
  scope: string[] | undefined,
  upsertOn?: string[],
): InsertBuilder {
  const meta = metaFor(table);
  let parsed = parseSelect(meta);
  const input = Array.isArray(data) ? data : [data];

  /** Default the family, then refuse rows that belong to, or point at, another family. */
  async function prepare(rows: Record<string, any>[]): Promise<Record<string, any>[]> {
    if (!scope) return rows.map((row) => toPrismaData(meta, row));
    const scoped = rows.map((row) => {
      if (!isTenantTable(table)) return row;
      const familyId = row.family_id || (scope.length === 1 ? scope[0] : undefined);
      if (!familyId || !scope.includes(familyId)) {
        throw new Error("Tenant scope violation: a family you belong to is required");
      }
      return { ...row, family_id: familyId };
    });
    const foreign = await findForeignParent(table, scoped, scope, (t) => getModel(client, t));
    if (foreign) throw new Error(`Tenant scope violation: ${foreign} belongs to another family`);
    return scoped.map((row) => toPrismaData(meta, row));
  }

  function write(record: Record<string, any>): Promise<any> {
    const model = getModel(client, table);
    if (!upsertOn) return model.create({ data: record, ...parsed.args });
    const fields = upsertOn.map((column) => toFieldName(meta, column));
    const key = Object.fromEntries(fields.map((field) => [field, record[field]]));
    // Prisma names a compound unique after its fields: { a_b: { a, b } }
    const where = fields.length === 1 ? key : { [fields.join("_")]: key };
    const tenant = scope ? buildTenantWhere(table, scope) : undefined;
    if (!isUniqueKey(meta, fields)) {
      // No unique index to upsert on, so look the row up first.
      return model
        .findFirst({ where: { ...key, ...(tenant ? { AND: [tenant] } : {}) }, select: { id: true } })
        .then((existing: { id: string } | null) =>
          existing
            ? model.update({ where: { id: existing.id }, data: record, ...parsed.args })
            : model.create({ data: record, ...parsed.args }),
        );
    }
    return model.upsert({
      where: tenant ? { ...where, AND: [tenant] } : where,
      create: record,
      update: record,
      ...parsed.args,
    });
  }

  const builder: InsertBuilder = {
    select(columns) {
      parsed = parseSelect(meta, columns);
      return builder;
    },
    async single(): Promise<SingleResult> {
      try {
        const [record] = await prepare(input.slice(0, 1));
        return { data: shapeRow(parsed, await write(record)), error: undefined };
      } catch (e: any) {
        return { data: null, error: reportError(table, "insert", e) };
      }
    },
    async execute(): Promise<QueryResult> {
      try {
        // createMany does not return rows, so write records individually.
        const results = await Promise.all((await prepare(input)).map(write));
        return { data: results.map((row) => shapeRow(parsed, row)), error: undefined };
      } catch (e: any) {
        return { data: [], error: reportError(table, "insert", e) };
      }
    },
  };

  return builder;
}

// ---------------------------------------------------------------------------
// Update / delete builders
// ---------------------------------------------------------------------------

const UNIQUE_FILTER_FIELDS: Record<string, Set<string>> = {
  profiles: new Set(["id"]),
  user_preferences: new Set(["user_id"]),
  grave_records: new Set(["id", "person_id"]),
  family_settings: new Set(["id", "setting_key"]),
  auth_users: new Set(["id", "email"]),
  password_reset_tokens: new Set(["id", "token_hash"]),
};

/** True when a unique column is matched by a plain value, i.e. at most one row. */
function hasUniqueSelector(table: string, columns: Record<string, any>): boolean {
  if (Object.values(columns).some(isConditionObject)) return false;
  return Object.keys(columns).some(
    (key) => key === "id" || UNIQUE_FILTER_FIELDS[table]?.has(key) === true,
  );
}

function createUpdateBuilder(
  client: any,
  table: string,
  data: Record<string, any>,
  scope: string[] | undefined,
): UpdateBuilder {
  const meta = metaFor(table);
  const filters = new WhereState(meta);
  const tenantWhere = scope ? buildTenantWhere(table, scope) : undefined;
  let parsed = parseSelect(meta);

  const add = (operator: string) => (column: string, value: any) => {
    filters.add(column, operator, value);
    return builder;
  };

  async function prepare(): Promise<Record<string, any>> {
    if (scope) {
      if (isTenantTable(table) && data.family_id !== undefined && !scope.includes(data.family_id)) {
        throw new Error("Tenant scope violation: cannot move a record to another family");
      }
      const foreign = await findForeignParent(table, [data], scope, (t) => getModel(client, t));
      if (foreign) throw new Error(`Tenant scope violation: ${foreign} belongs to another family`);
    }
    const record = toPrismaData(meta, data);
    // The database has no trigger for this, and clients sync by updated_at.
    const updatedAt = findField(meta, "updated_at");
    if (updatedAt && !(updatedAt.name in record)) record[updatedAt.name] = new Date();
    return record;
  }

  async function updateOne(): Promise<any> {
    const record = await prepare();
    const row = await getModel(client, table).update({
      where: filters.build(tenantWhere),
      data: record,
      ...parsed.args,
    });
    return shapeRow(parsed, row) ?? null;
  }

  async function single(): Promise<SingleResult> {
    try {
      return { data: await updateOne(), error: undefined };
    } catch (e: any) {
      return { data: null, error: reportError(table, "update", e) };
    }
  }

  const builder: UpdateBuilder = {
    eq: add("eq"),
    neq: add("neq"),
    in: add("in"),
    gt: add("gt"),
    gte: add("gte"),
    lt: add("lt"),
    lte: add("lte"),
    select(columns) {
      parsed = parseSelect(meta, columns);
      return builder;
    },
    single,
    maybeSingle: single,
    async execute(): Promise<QueryResult> {
      try {
        if (hasUniqueSelector(table, filters.columns)) {
          return { data: [await updateOne()], error: undefined };
        }
        const record = await prepare();
        const { count } = await getModel(client, table).updateMany({
          where: filters.build(tenantWhere),
          data: record,
        });
        return { data: [], error: undefined, count };
      } catch (e: any) {
        return { data: [], error: reportError(table, "update", e) };
      }
    },
  };

  return builder;
}

function createDeleteBuilder(client: any, table: string, tenantWhere?: Record<string, any>): DeleteBuilder {
  const filters = new WhereState(metaFor(table));

  const add = (operator: string) => (column: string, value: any) => {
    filters.add(column, operator, value);
    return builder;
  };

  const builder: DeleteBuilder = {
    eq: add("eq"),
    neq: add("neq"),
    in: add("in"),
    async execute(): Promise<QueryResult> {
      try {
        const model = getModel(client, table);
        const where = filters.build(tenantWhere);
        if (hasUniqueSelector(table, filters.columns)) {
          return { data: [await model.delete({ where })], error: undefined };
        }
        const { count } = await model.deleteMany({ where });
        return { data: [], error: undefined, count };
      } catch (e: any) {
        return { data: [], error: reportError(table, "delete", e) };
      }
    },
  };

  return builder;
}

// ---------------------------------------------------------------------------
// PrismaAdapter
// ---------------------------------------------------------------------------

/** Prisma defaults to 5 seconds, too short to import a large family tree. */
const TRANSACTION_LIMITS = { maxWait: 10_000, timeout: 120_000 };

/**
 * PrismaAdapter implements DatabaseAdapter by translating the fluent query
 * builder chain into Prisma client calls.
 *
 * `tenantScope` limits every tenant-owned table to those families, for reads
 * and writes. An empty array matches nothing; undefined means unscoped and is
 * reserved for platform administration, cron jobs and explicitly public pages.
 */
export class PrismaAdapter implements DatabaseAdapter {
  private client: any;
  private scope?: string[];

  constructor(client?: any, tenantScope?: string | string[]) {
    if (client) this.client = client;
    this.scope = typeof tenantScope === "string" ? [tenantScope] : tenantScope;
  }

  async transaction<T>(callback: (db: DatabaseAdapter) => Promise<T>): Promise<T> {
    return this.getClient().$transaction(async (tx: any) => {
      return callback(new PrismaAdapter(tx, this.scope));
    }, TRANSACTION_LIMITS);
  }

  private getClient(): any {
    if (!this.client) {
      // Loaded at runtime only when PrismaAdapter is actually used.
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
    const scope = this.scope;
    const tenantWhere = scope ? buildTenantWhere(table, scope) : undefined;

    return {
      select(columns?: string, options?: { count?: "exact" | "planned" | "estimated"; head?: boolean }): QueryBuilder {
        return createQueryBuilder(client, table, scope).select(columns ?? "*", options);
      },
      insert(data: Record<string, any> | Record<string, any>[]): InsertBuilder {
        return createInsertBuilder(client, table, data, scope);
      },
      update(data: Record<string, any>): UpdateBuilder {
        return createUpdateBuilder(client, table, data, scope);
      },
      delete(): DeleteBuilder {
        return createDeleteBuilder(client, table, tenantWhere);
      },
      upsert(
        data: Record<string, any> | Record<string, any>[],
        options?: { onConflict: string }
      ): InsertBuilder {
        const conflict = (options?.onConflict ?? "id").split(",").map((column) => column.trim());
        return createInsertBuilder(client, table, data, scope, conflict);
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
