import type { DatabaseAdapter } from "@/lib/db/types";
import { getStorage } from "@/lib/storage";
import { findStoredFile } from "@/lib/storage/stored-file";
import { readBackup } from "./export";
import { cleanRow } from "./restore";
import { FILE_PREFIX, PRIVATE_FIELDS } from "./tables";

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

/** The address of a picture, the same whether it names this server or not. */
function filed(value: unknown): unknown {
  const stored = findStoredFile(getStorage(), value);
  return stored ? `${FILE_PREFIX}${stored.bucket}/${stored.path}` : value;
}

/** Everything a restore writes about each person, as text, the way the file went through JSON. */
function peopleOf(persons: Row[], details: Row[]): Map<string, Row> {
  const own = new Map(details.map(({ person_id, ...rest }) => [person_id, rest]));
  const people = persons.map((person) => ({ ...person, ...(person.avatar_url && { avatar_url: filed(person.avatar_url) }), ...own.get(person.id) }) as Row);
  return new Map(people.map((person) => [person.id, JSON.parse(JSON.stringify(person))]));
}

export async function compareBackup(db: DatabaseAdapter, rows: Record<string, Row[]>): Promise<Comparison> {
  // The family as it would be written into a file now: like is compared with like.
  const backup = JSON.parse(JSON.stringify(await readBackup(db, { privateDetails: true })));
  const now = peopleOf(
    backup.persons.map((person: Row) => cleanRow("persons", person)),
    backup.persons.map((person: Row) => ({ person_id: person.id, ...Object.fromEntries(PRIVATE_FIELDS.map((field) => [field, person[field]])) })),
  );
  const file = peopleOf(rows.persons, rows.private ?? []);
  const names = (list: Row[]) => list.map(({ full_name }) => full_name as string).sort((a, b) => a.localeCompare(b, "vi"));
  return {
    lists: COMPARED.map((key) => ({ key, now: backup[key].length, file: rows[key]?.length ?? null })),
    added: names([...file.values()].filter(({ id }) => !now.has(id))),
    removed: names([...now.values()].filter(({ id }) => !file.has(id))),
    changed: names([...file.values()].filter((person) => now.has(person.id) && !same(now.get(person.id)!, person))),
  };
}
