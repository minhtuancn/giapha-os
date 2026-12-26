// Resolves display names for user accounts. Accounts are identified by the
// linked family member first, then by the name on the profile itself.

import { getDb } from "@/lib/db";

export async function getAccountNames(userIds: Array<string | null | undefined>): Promise<Map<string, string>> {
  const ids = [...new Set(userIds.filter((id): id is string => Boolean(id)))];
  if (ids.length === 0) return new Map();

  const db = getDb();
  const { data: profiles } = await db
    .from("profiles")
    .select("id, full_name, linked_person_id")
    .in("id", ids)
    .execute();
  const rows = (profiles ?? []) as Array<{ id: string; full_name: string | null; linked_person_id: string | null }>;

  const personIds = rows.map((row) => row.linked_person_id).filter(Boolean);
  const { data: persons } = personIds.length
    ? await db.from("persons").select("id, full_name").in("id", personIds).execute()
    : { data: [] };
  const personNames = new Map(
    ((persons ?? []) as Array<{ id: string; full_name: string }>).map((p) => [p.id, p.full_name]),
  );

  const names = new Map<string, string>();
  for (const row of rows) {
    const name = (row.linked_person_id && personNames.get(row.linked_person_id)) || row.full_name;
    if (name) names.set(row.id, name);
  }
  return names;
}

/** Adds `author: { id, full_name }` to rows that carry an `author_id`. */
export async function withAuthors<T extends { author_id: string }>(
  rows: T[],
): Promise<Array<T & { author: { id: string; full_name: string | null } }>> {
  const names = await getAccountNames(rows.map((row) => row.author_id));
  return rows.map((row) => ({
    ...row,
    author: { id: row.author_id, full_name: names.get(row.author_id) ?? null },
  }));
}
