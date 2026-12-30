// Resolves display names for user accounts. Accounts are identified by the
// linked family member first, then by the name on the profile itself.

import { getDb } from "@/lib/db";

export interface Account {
  id: string;
  full_name: string | null;
  /** The photo of the family member the account belongs to. */
  avatar_url: string | null;
  gender: string | null;
}

export async function getAccounts(userIds: Array<string | null | undefined>): Promise<Map<string, Account>> {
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
    ? await db.from("persons").select("id, full_name, avatar_url, gender").in("id", personIds).execute()
    : { data: [] };
  const byId = new Map(((persons ?? []) as Account[]).map((person) => [person.id, person]));

  return new Map(
    rows.map(({ id, full_name, linked_person_id }) => {
      const person = byId.get(linked_person_id ?? "");
      return [id, { id, full_name: person?.full_name || full_name, avatar_url: person?.avatar_url ?? null, gender: person?.gender ?? null }];
    }),
  );
}

export async function getAccountNames(userIds: Array<string | null | undefined>): Promise<Map<string, string>> {
  const accounts = await getAccounts(userIds);
  return new Map([...accounts].flatMap(([id, { full_name }]) => (full_name ? [[id, full_name] as const] : [])));
}

/** Adds `author` with name and photo to rows that carry an `author_id`. */
export async function withAuthors<T extends { author_id: string }>(rows: T[]): Promise<Array<T & { author: Account }>> {
  const accounts = await getAccounts(rows.map((row) => row.author_id));
  return rows.map((row) => ({ ...row, author: accounts.get(row.author_id) ?? { id: row.author_id, full_name: null, avatar_url: null, gender: null } }));
}
