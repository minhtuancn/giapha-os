// lib/db/model-metadata.ts
//
// Callers of the adapter use database (snake_case) table and column names,
// while some Prisma models expose camelCase fields through @map. This module
// resolves names from the generated Prisma metadata so both spellings work.

export interface FieldMeta {
  name: string;
  dbName?: string | null;
  kind: string;
  type: string;
  isList: boolean;
  isRequired?: boolean;
  isId?: boolean;
  isUnique?: boolean;
  relationName?: string | null;
  relationFromFields?: readonly string[];
}

export interface ModelMeta {
  name: string;
  dbName?: string | null;
  fields: readonly FieldMeta[];
  uniqueFields?: readonly (readonly string[])[];
  primaryKey?: { fields: readonly string[] } | null;
}

let modelsByAccessor: Map<string, ModelMeta> | undefined;

function loadModels(): Map<string, ModelMeta> {
  if (modelsByAccessor) return modelsByAccessor;
  const map = new Map<string, ModelMeta>();
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Prisma } = require("@prisma/client");
    for (const model of (Prisma?.dmmf?.datamodel?.models ?? []) as ModelMeta[]) {
      map.set(model.name.charAt(0).toLowerCase() + model.name.slice(1), model);
    }
  } catch {
    // Prisma client not generated (e.g. isolated unit tests): names pass through.
  }
  modelsByAccessor = map;
  return map;
}

export function getModelMeta(accessor: string | undefined): ModelMeta | undefined {
  return accessor ? loadModels().get(accessor) : undefined;
}

export function getModelMetaByType(type: string): ModelMeta | undefined {
  return getModelMeta(type.charAt(0).toLowerCase() + type.slice(1));
}

const toCamel = (value: string) => value.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());

export function findField(meta: ModelMeta | undefined, column: string): FieldMeta | undefined {
  if (!meta) return undefined;
  return (
    meta.fields.find((field) => field.name === column) ??
    meta.fields.find((field) => field.dbName === column) ??
    meta.fields.find((field) => field.kind !== "object" && field.name === toCamel(column))
  );
}

/** Database column name → Prisma field name. Unknown names pass through so Prisma reports them. */
export function toFieldName(meta: ModelMeta | undefined, column: string): string {
  return findField(meta, column)?.name ?? column;
}

/** Convert a filter/write value to the type Prisma expects for the field. */
export function coerceValue(field: FieldMeta | undefined, value: any): any {
  if (value === null || value === undefined || !field || field.isList) return value;
  if (Array.isArray(value)) return value.map((item) => coerceValue(field, item));
  if (typeof value !== "string") return value;
  switch (field.type) {
    case "DateTime": {
      const date = new Date(value);
      return Number.isNaN(date.getTime()) ? value : date;
    }
    case "Int":
    case "Float":
      return value.trim() !== "" && !Number.isNaN(Number(value)) ? Number(value) : value;
    case "Boolean":
      return value === "true" ? true : value === "false" ? false : value;
    default:
      return value;
  }
}

function dbNull(): unknown {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require("@prisma/client").Prisma.DbNull;
}

/** Rename written columns to Prisma fields. */
export function toPrismaData(meta: ModelMeta | undefined, data: Record<string, any>): Record<string, any> {
  if (!meta) return data;
  return Object.fromEntries(
    Object.entries(data).map(([column, value]) => {
      const field = findField(meta, column);
      // Prisma refuses a plain null for JSON columns.
      if (field?.type === "Json" && value === null) return [field.name, dbNull()];
      return [field?.name ?? column, field?.kind === "object" ? value : coerceValue(field, value)];
    }),
  );
}

/**
 * `@db.Date` fields per model: calendar days, returned as "YYYY-MM-DD". Prisma
 * does not expose the native type at runtime; a test keeps this list complete.
 */
export const DATE_COLUMNS: Record<string, string[]> = {
  CustomEvent: ["event_date"],
  GraveEvent: ["event_date"],
  SitePhoto: ["taken_on"],
  EventReply: ["occurs_on"],
  CareJob: ["due_on", "paid_on"],
  NotificationLog: ["scheduled_date"],
  ReminderLog: ["scheduled_date"],
  GalleryItem: ["eventDate"],
};

/**
 * Shape a Prisma row the way callers and types/ expect it: dates as strings,
 * and the database column name for every @map'd field next to the Prisma name.
 */
export function toDbRow<T>(meta: ModelMeta | undefined, row: T): T {
  if (!meta || row === null || typeof row !== "object") return row;
  const mapped = meta.fields.filter((field) => field.dbName && field.dbName !== field.name);
  const result: Record<string, any> = { ...(row as Record<string, any>) };
  const days = DATE_COLUMNS[meta.name] ?? [];
  for (const [name, value] of Object.entries(result)) {
    if (!(value instanceof Date)) continue;
    const iso = value.toISOString();
    result[name] = days.includes(name) ? iso.slice(0, 10) : iso;
  }
  for (const field of mapped) {
    if (field.name in result) result[field.dbName as string] = result[field.name];
  }
  return result as T;
}
