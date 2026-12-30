import type { DatabaseAdapter } from "@/lib/db/types";
import { getDb } from "@/lib/db";
import { getModelMetaByTable } from "@/lib/db/prisma-adapter";
import { coerceValue, findField } from "@/lib/db/model-metadata";
import { getStorage } from "@/lib/storage";
import { isSafeFile } from "@/lib/storage/stored-file";
import { BACKUP_TABLES, FILE_PREFIX, PRIVATE_FIELDS, type BackupTable } from "./tables";

type Row = Record<string, any>;

/** Something is wrong with the file; `key` is a message under `backupErrors`. */
export class BackupError extends Error {
  constructor(readonly key: string, readonly values: Record<string, string | number> = {}) {
    super(key);
  }
}

const CHUNK = 200;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const GENDERS = ["male", "female", "other"];
const RELATIONSHIP_TYPES = [
  "marriage", "biological_child", "adopted_child", "step_parent", "sibling", "half_sibling", "godparent",
];
const LIMITS: Record<string, number> = { persons: 50_000, relationships: 200_000 };

/**
 * Keep the columns this version knows, in the type the database wants. CSV
 * cells are all text, and an empty one means nothing was recorded.
 */
export function cleanRow(table: string, input: unknown): Row {
  if (typeof input !== "object" || input === null) throw new BackupError("invalidRow", { table });
  const meta = getModelMetaByTable(table);
  const row: Row = {};
  for (const [column, raw] of Object.entries(input)) {
    const field = findField(meta, column);
    if (!field || field.kind === "object") continue;
    const name = field.dbName ?? field.name;
    if (name === "family_id" || name in row) continue;
    let value = raw === "" ? null : raw;
    if (typeof value === "string" && (field.isList || field.type === "Json")) {
      try {
        value = JSON.parse(value);
      } catch {
        value = null;
      }
    }
    // Let the database fill in what is required but missing from the file.
    if (value === null || value === undefined) {
      if (field.isRequired) continue;
      value = null;
    }
    row[name] = coerceValue(field, value);
  }
  return row;
}

function checkPerson(person: Row, number: number) {
  const name = person.full_name;
  if (typeof person.id !== "string" || !UUID.test(person.id)) throw new BackupError("personId", { number });
  if (typeof name !== "string" || !name.trim() || name.length > 255) throw new BackupError("personName", { number });
  if (!GENDERS.includes(person.gender)) throw new BackupError("personGender", { number, name });
  for (const column of ["birth_year", "birth_month", "birth_day", "death_year", "death_month", "death_day"]) {
    if (person[column] != null && !Number.isInteger(person[column])) throw new BackupError("personDate", { number, name });
  }
  const { birth_year: birth, death_year: death } = person;
  if (birth != null && (birth < 1 || birth > 2100)) throw new BackupError("personDate", { number, name });
  if (birth != null && death != null && death < birth) throw new BackupError("personDeathBeforeBirth", { number, name });
}

function checkRelationship(relationship: Row, number: number, people: Set<string>) {
  if (!RELATIONSHIP_TYPES.includes(relationship.type)) throw new BackupError("relationshipType", { number });
  if (!people.has(relationship.person_a) || !people.has(relationship.person_b) || relationship.person_a === relationship.person_b) {
    throw new BackupError("relationshipPeople", { number });
  }
}

/** Checks the file and returns its rows per key; only keys the file has are present. */
export function parseBackup(payload: unknown): Record<string, Row[]> {
  const file = payload as Row | null;
  if (typeof file !== "object" || file === null || !Array.isArray(file.persons) || !Array.isArray(file.relationships)) {
    throw new BackupError("structure");
  }
  if (file.persons.length === 0) throw new BackupError("empty");
  for (const [key, limit] of Object.entries(LIMITS)) {
    if (file[key].length > limit) throw new BackupError("tooMany", { limit });
  }
  const rows: Record<string, Row[]> = {
    relationships: file.relationships.map((row: unknown) => {
      const { id: _id, ...relationship } = cleanRow("relationships", row);
      return relationship;
    }),
  };
  for (const { key, table, id } of BACKUP_TABLES) {
    if (!Array.isArray(file[key])) continue;
    rows[key] = file[key].map((row: unknown) => cleanRow(table, row));
    if (key !== "persons" && rows[key].some((row) => id.some((column) => !UUID.test(row[column] ?? "")))) {
      throw new BackupError("invalidRow", { table });
    }
  }
  rows.persons.forEach((person, index) => checkPerson(person, index + 1));
  const people = new Set(rows.persons.map(({ id }) => id as string));
  if (people.size !== rows.persons.length) throw new BackupError("duplicatePerson");
  rows.relationships.forEach((relationship, index) => checkRelationship(relationship, index + 1, people));
  rows.private = (file.persons as Row[])
    .map((person) => cleanRow("person_details_private", { ...person, person_id: person.id }))
    .map((row) => ({ person_id: row.person_id, ...Object.fromEntries(PRIVATE_FIELDS.map((field) => [field, row[field] ?? null])) }) as Row)
    .filter((row) => PRIVATE_FIELDS.some((field) => row[field]));
  return rows;
}

/** Stored files point back at this server; anything unsafe is dropped. */
function localFile(value: unknown): unknown {
  if (typeof value !== "string" || !value.startsWith(FILE_PREFIX)) return value;
  const [bucket, ...path] = value.slice(FILE_PREFIX.length).split("/");
  const file = { bucket, path: path.join("/") };
  return isSafeFile(file) ? getStorage().getPublicUrl(file.bucket, file.path) : null;
}

async function knownUsers(rows: Record<string, Row[]>): Promise<Set<string>> {
  const ids = new Set<string>();
  for (const { key, users = [] } of BACKUP_TABLES) {
    for (const row of rows[key] ?? []) for (const column of users) if (row[column]) ids.add(row[column]);
  }
  if (ids.size === 0) return ids;
  const { data } = await getDb().from("profiles").select("id").in("id", [...ids]).execute();
  return new Set((data ?? []).map(({ id }: Row) => id));
}

/**
 * Replaces the family's data with a backup, inside the caller's transaction.
 * Tables the file does not have (older versions, GEDCOM) are left alone. Rows
 * that stay are updated in place: deleting a person would cascade to
 * everything recorded about them.
 */
export async function restoreBackup(db: DatabaseAdapter, rows: Record<string, Row[]>, userId: string): Promise<Record<string, number>> {
  const run = async (query: { execute(): Promise<{ data?: any; error?: string }> }, table: string): Promise<Row[]> => {
    const { data, error } = await query.execute();
    if (error) throw new Error(`Restore of ${table} failed: ${error}`);
    return data ?? [];
  };
  const upsert = async (table: string, list: Row[], id: string[]) => {
    for (let i = 0; i < list.length; i += CHUNK) {
      await run(db.from(table).upsert(list.slice(i, i + CHUNK), { onConflict: id.join(",") }), table);
    }
  };
  const users = await knownUsers(rows);
  /** Ids each table ends up with, to resolve references. */
  const present: Record<string, Set<string>> = {};
  const counts: Record<string, number> = {};
  const prepare = ({ refs = {}, required = [], users: userColumns = [], file, files, key }: BackupTable, row: Row): Row | null => {
    const next = { ...row };
    for (const [column, parent] of Object.entries(refs)) {
      if (next[column] && !present[parent].has(next[column])) next[column] = null;
      if (!next[column] && required.includes(column)) return null;
    }
    for (const column of userColumns) if (!users.has(next[column])) next[column] = null;
    if (file) {
      next[file] = localFile(next[file]);
      if (next[file] === null && file !== "avatar_url" && file !== "panorama_url") next[file] = "";
    }
    if (files) next[files] = (Array.isArray(next[files]) ? next[files] : []).map(localFile).filter((url: unknown) => typeof url === "string");
    if (key === "branches") next.root_person_id = null;
    if (key === "gallery_items") next.uploaded_by = next.uploaded_by || userId;
    return next;
  };

  for (const definition of BACKUP_TABLES) {
    const { key, table, id } = definition;
    const single = id.length === 1;
    const current = await run(db.from(table).select(id.join(", ")), table);
    if (!rows[key]) {
      present[key] = new Set(current.map((row) => row.id));
      continue;
    }
    const list = rows[key].map((row) => prepare(definition, row)).filter((row) => row !== null);
    present[key] = new Set(list.map((row) => row.id));
    if (single) {
      const gone = current.map((row) => row.id).filter((value) => !present[key].has(value));
      for (let i = 0; i < gone.length; i += CHUNK) {
        await run(db.from(table).delete().in("id", gone.slice(i, i + CHUNK)), table);
      }
    } else if (current.length) {
      await run(db.from(table).delete().in(id[0], [...new Set(current.map((row) => row[id[0]]))]), table);
    }
    await upsert(table, list, id);
    counts[key] = list.length;
  }

  for (const { id, root_person_id } of rows.branches ?? []) {
    if (root_person_id && present.persons.has(root_person_id)) {
      await run(db.from("branches").update({ root_person_id }).eq("id", id), "branches");
    }
  }
  await upsert("person_details_private", rows.private, ["person_id"]);
  await run(db.from("relationships").delete().neq("id", "00000000-0000-0000-0000-000000000000"), "relationships");
  for (let i = 0; i < rows.relationships.length; i += CHUNK) {
    await run(db.from("relationships").insert(rows.relationships.slice(i, i + CHUNK)), "relationships");
  }
  counts.relationships = rows.relationships.length;
  return counts;
}
