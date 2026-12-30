import "server-only";

import { getDb } from "@/lib/db";

/** A letter to somebody who has died. Nobody answers it, and no model ever reads or writes one. */
export interface Letter {
  id: string;
  body: string;
  shared: boolean;
  at: string;
  mine: boolean;
  writer: string;
}

const LONGEST = 5000;

type Row = { id: string; body: string; shared: boolean; created_at: string | Date; user_id: string };

/** My own letters and those others chose to share, the newest first. */
export async function lettersTo(familyId: string, personId: string, userId: string): Promise<Letter[]> {
  const db = getDb(familyId);
  const table = () => db.from("person_letters").select("id, body, shared, created_at, user_id").eq("person_id", personId);
  const [mine, shared] = await Promise.all([table().eq("user_id", userId).execute(), table().eq("shared", true).neq("user_id", userId).execute()]);
  if (mine.error || shared.error) throw new Error("Failed to read letters");
  const rows = [...((mine.data ?? []) as Row[]), ...((shared.data ?? []) as Row[])].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  const writers = [...new Set(rows.map(({ user_id }) => user_id))];
  const { data: profiles } = writers.length ? await getDb().from("profiles").select("id, full_name").in("id", writers).execute() : { data: [] };
  const names = new Map(((profiles ?? []) as Array<{ id: string; full_name: string | null }>).map(({ id, full_name }) => [id, full_name?.trim() ?? ""]));
  return rows.map(({ id, body, shared: told, created_at, user_id }) => ({ id, body, shared: told, at: new Date(created_at).toISOString(), mine: user_id === userId, writer: names.get(user_id) ?? "" }));
}

/** Only to the dead, by a member of their family. */
export async function writeLetter(familyId: string, personId: string, userId: string, body: string, shared: boolean): Promise<boolean> {
  const text = body.trim().slice(0, LONGEST);
  if (!text) return false;
  const db = getDb(familyId);
  const { data: person } = await db.from("persons").select("id").eq("id", personId).eq("is_deceased", true).maybeSingle();
  if (!person) return false;
  const { error } = await db.from("person_letters").insert({ person_id: personId, user_id: userId, body: text, shared }).execute();
  return !error;
}

/** Shares a letter, keeps it to oneself again, or takes it away. Only its writer can. */
export async function changeLetter(familyIds: string[], id: string, userId: string, change: { shared: boolean } | "delete"): Promise<boolean> {
  const db = getDb(familyIds);
  const { data: letter } = await db.from("person_letters").select("id").eq("id", id).eq("user_id", userId).maybeSingle();
  if (!letter) return false;
  const letters = db.from("person_letters");
  const { error } = change === "delete" ? await letters.delete().eq("id", id).eq("user_id", userId).execute() : await letters.update({ shared: change.shared }).eq("id", id).eq("user_id", userId).execute();
  return !error;
}
