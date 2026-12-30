import type { DatabaseAdapter } from "@/lib/db/types";
import { getModelMetaByTable } from "@/lib/db/prisma-adapter";
import { cleanRow } from "./restore";
import { BACKUP_TABLES } from "./tables";

type Row = Record<string, any>;

/** What a restore would do, worked out before anything is touched. */
export interface Comparison {
  /** Rows of each list, now and in the file; null where the file does not hold the list, which then stays. */
  lists: Array<{ key: string; now: number; file: number | null }>;
  added: string[];
  removed: string[];
  changed: string[];
}

/** Lists worth naming to the reader; the others belong to these. */
export const COMPARED = ["persons", "relationships", "branches", "graves", "cemeteries", "family_events", "custom_events", "person_photos", "gallery_items"];
/** Set by the system: a difference here is no difference to the reader. */
const IGNORED = new Set(["created_at", "updated_at", "family_id"]);

const same = (a: Row, b: Row) => Object.keys(b).every((column) => IGNORED.has(column) || JSON.stringify(a[column] ?? null) === JSON.stringify(b[column] ?? null));

export async function compareBackup(db: DatabaseAdapter, rows: Record<string, Row[]>): Promise<Comparison> {
  const read = async (table: string, columns: string): Promise<Row[]> => {
    const { data, error } = await db.from(table).select(columns).execute();
    if (error) throw new Error(`Could not read ${table}: ${error}`);
    return (data ?? []) as Row[];
  };
  const definitions = [{ key: "relationships", table: "relationships" }, ...BACKUP_TABLES].filter(({ key }) => COMPARED.includes(key));
  const lists = await Promise.all(
    definitions.map(async ({ key, table }) => ({ key, now: key === "persons" ? 0 : (await read(table, getModelMetaByTable(table)?.fields.some(({ name }) => name === "id") ? "id" : "*")).length, file: rows[key]?.length ?? null })),
  );
  // Through JSON and back, as the file went, so that dates compare as text.
  const people: Row[] = JSON.parse(JSON.stringify(await read("persons", "*"))).map((row: Row) => JSON.parse(JSON.stringify(cleanRow("persons", row))));
  lists.find(({ key }) => key === "persons")!.now = people.length;
  const now = new Map(people.map((person) => [person.id as string, person]));
  const file = new Map(rows.persons.map((person) => [person.id as string, JSON.parse(JSON.stringify(person)) as Row]));
  const names = (list: Row[]) => list.map(({ full_name }) => full_name as string).sort((a, b) => a.localeCompare(b, "vi"));
  return {
    lists: lists.sort((a, b) => COMPARED.indexOf(a.key) - COMPARED.indexOf(b.key)),
    added: names([...file.values()].filter(({ id }) => !now.has(id))),
    removed: names(people.filter(({ id }) => !file.has(id))),
    changed: names([...file.values()].filter((person) => now.has(person.id) && !same(now.get(person.id)!, person))),
  };
}
