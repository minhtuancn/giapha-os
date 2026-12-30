import type { DatabaseAdapter } from "@/lib/db/types";
import { getStorage } from "@/lib/storage";
import { findStoredFile } from "@/lib/storage/stored-file";
import { BACKUP_TABLES, FILE_PREFIX, PRIVATE_FIELDS } from "./tables";

type Row = Record<string, any>;

export interface Backup {
  version: string;
  exported_at: string;
  root_person_id: string | null;
  persons: Row[];
  relationships: Row[];
  [key: string]: any;
}

const CHILD_TYPES = new Set(["biological_child", "adopted_child", "parent_child"]);
const SPOUSE_TYPES = new Set(["marriage", "spouse"]);

/** A person, their descendants, and everybody those are married to. */
export function collectSubtree(rootId: string, relationships: Row[]): Set<string> {
  const children = new Map<string, string[]>();
  const spouses = new Map<string, string[]>();
  const add = (map: Map<string, string[]>, from: string, to: string) => map.set(from, [...(map.get(from) ?? []), to]);
  for (const { type, person_a, person_b } of relationships) {
    if (CHILD_TYPES.has(type)) add(children, person_a, person_b);
    if (SPOUSE_TYPES.has(type)) {
      add(spouses, person_a, person_b);
      add(spouses, person_b, person_a);
    }
  }
  const people = new Set<string>();
  const queue = [rootId];
  for (let id = queue.pop(); id; id = queue.pop()) {
    if (people.has(id)) continue;
    people.add(id);
    queue.push(...(children.get(id) ?? []), ...(spouses.get(id) ?? []));
  }
  return people;
}

/** Drop rows whose person, or parent row, is not part of the subtree. */
function keepSubtree(backup: Backup, people: Set<string>) {
  const kept: Record<string, Set<string>> = { persons: people };
  backup.persons = backup.persons.filter(({ id }) => people.has(id));
  backup.relationships = backup.relationships.filter((r) => people.has(r.person_a) && people.has(r.person_b));
  for (const { key, refs = {} } of BACKUP_TABLES) {
    if (key === "persons" || !backup[key]) continue;
    const owners = Object.entries(refs).filter(([column]) => ["person_id", "organizer_person_id", "grave_id", "event_id", "job_id"].includes(column));
    backup[key] = (backup[key] as Row[]).filter((row) =>
      owners.every(([column, parent]) => !row[column] || kept[parent].has(row[column])),
    );
    kept[key] = new Set((backup[key] as Row[]).map(({ id }) => id));
  }
}

/** Reads a whole family, or one subtree of it. Pass a family-scoped adapter. */
export async function readBackup(db: DatabaseAdapter, { rootId, privateDetails }: { rootId?: string | null; privateDetails: boolean }): Promise<Backup> {
  const read = async (table: string): Promise<Row[]> => {
    const { data, error } = await db.from(table).select("*").execute();
    if (error) throw new Error(`Could not read ${table}: ${error}`);
    return (data ?? []) as Row[];
  };
  const storage = getStorage();
  const backup: Backup = {
    version: "3.0",
    exported_at: new Date().toISOString(),
    root_person_id: rootId ?? null,
    persons: [],
    relationships: await read("relationships"),
  };
  const included = BACKUP_TABLES.filter(({ confidential }) => privateDetails || !confidential);
  const tables = await Promise.all(included.map(({ table }) => read(table)));
  const portable = (value: unknown) => {
    const stored = findStoredFile(storage, value);
    return stored ? `${FILE_PREFIX}${stored.bucket}/${stored.path}` : value;
  };
  included.forEach(({ key, file, files }, index) => {
    backup[key] = tables[index].map((row) => ({
      ...row,
      ...(file && { [file]: portable(row[file]) }),
      ...(files && Array.isArray(row[files]) && { [files]: row[files].map(portable) }),
    }));
  });
  if (privateDetails) {
    const details = new Map((await read("person_details_private")).map((row) => [row.person_id, row]));
    backup.persons = backup.persons.map((person) => ({
      ...person,
      ...Object.fromEntries(PRIVATE_FIELDS.map((field) => [field, details.get(person.id)?.[field] ?? null])),
    }));
  }
  if (rootId && backup.persons.some(({ id }) => id === rootId)) {
    keepSubtree(backup, collectSubtree(rootId, backup.relationships));
  }
  return backup;
}
