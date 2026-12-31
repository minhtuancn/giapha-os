import "server-only";
import { getDb } from "@/lib/db";
import type { DatabaseAdapter } from "@/lib/db/types";
import { CHILD_TYPES, MARRIAGE_TYPES } from "@/lib/kinship/links";
import type { AuthResult } from "@/utils/api/auth";
import { logAudit } from "@/utils/auditLog";
import { announceUpdate, PERSON_FIELDS, valuesOf } from "./update";

type Row = Record<string, any>;
interface Link {
  id: string;
  type: string;
  person_a: string;
  person_b: string;
  marriage_order: number | null;
}

/** Why two records cannot be made one; the user is told in their words. */
export type MergeRefusal = "SAME" | "NOT_FOUND" | "LINKED" | "LINE" | "PARENTS" | "GRAVES";

const empty = (value: unknown) => value === null || value === undefined || value === "" || (Array.isArray(value) && value.length === 0);

/** A date is taken whole, with its other calendar, or not at all. */
const DATES = {
  birth: ["birth_year", "birth_month", "birth_day", "lunar_birth_year", "lunar_birth_month", "lunar_birth_day", "lunar_birth_is_leap_month"],
  death: ["death_year", "death_month", "death_day", "lunar_death_year", "lunar_death_month", "lunar_death_day", "lunar_death_is_leap_month"],
};
/** What stays as the kept record says, whatever the other says. */
const OWN = new Set(["full_name", "is_in_law", "privacy_level", "national_id", ...DATES.birth, ...DATES.death]);

/** What the kept record lacks and the other knows. Its name is kept; the other name joins its other names. */
export function factsFrom(keep: Row, drop: Row): Row {
  const facts: Row = {};
  for (const field of PERSON_FIELDS) if (!OWN.has(field) && empty(keep[field]) && !empty(drop[field])) facts[field] = drop[field];
  for (const columns of Object.values(DATES)) {
    // The leap-month flag is false on a record with no date at all, so only the date's own parts say whether it is there.
    const parts = columns.filter((column) => !column.endsWith("_is_leap_month"));
    if (parts.every((column) => empty(keep[column])) && parts.some((column) => !empty(drop[column]))) {
      for (const column of columns) facts[column] = drop[column] ?? null;
    }
  }
  if (drop.is_deceased && !keep.is_deceased) facts.is_deceased = true;
  else delete facts.is_deceased;
  const names = [keep.other_names, drop.other_names].filter(Boolean).join(", ");
  const known = names.split(/,\s*/u).map((name) => name.trim().toLowerCase());
  const other = drop.full_name && drop.full_name !== keep.full_name && !known.includes(String(drop.full_name).trim().toLowerCase()) ? drop.full_name : null;
  const together = [names, other].filter(Boolean).join(", ");
  if (together && together !== (keep.other_names ?? "")) facts.other_names = together.slice(0, 200);
  return facts;
}

const reachFrom = (start: string, next: Map<string, string[]>) => {
  const found = new Set<string>();
  const queue = [start];
  for (const id of queue) {
    for (const other of next.get(id) ?? []) {
      if (found.has(other)) continue;
      found.add(other);
      queue.push(other);
    }
  }
  return found;
};

/** What stands in the way of making two records of one family one, read from their links. */
export function refusalOf(keepId: string, dropId: string, links: Link[]): MergeRefusal | null {
  const down = new Map<string, string[]>();
  const up = new Map<string, string[]>();
  for (const { type, person_a, person_b } of links) {
    if (!CHILD_TYPES.includes(type)) continue;
    down.set(person_a, [...(down.get(person_a) ?? []), person_b]);
    up.set(person_b, [...(up.get(person_b) ?? []), person_a]);
  }
  if (reachFrom(keepId, down).has(dropId) || reachFrom(dropId, down).has(keepId)) return "LINE";
  const parents = new Set([...(up.get(keepId) ?? []), ...(up.get(dropId) ?? [])]);
  return parents.size > 2 ? "PARENTS" : null;
}

/** The links of the other record, moved to the kept one: those it has already, and those between the two, go. */
export function movedLinks(keepId: string, dropId: string, links: Link[]): { move: Array<{ id: string; person_a: string; person_b: string }>; remove: string[] } {
  const swap = (id: string) => (id === dropId ? keepId : id);
  const kept = new Set(links.filter(({ person_a, person_b }) => person_a !== dropId && person_b !== dropId).map(({ type, person_a, person_b, marriage_order }) => key(type, person_a, person_b, marriage_order)));
  const move: Array<{ id: string; person_a: string; person_b: string }> = [];
  const remove: string[] = [];
  for (const link of links) {
    if (link.person_a !== dropId && link.person_b !== dropId) continue;
    const [a, b] = [swap(link.person_a), swap(link.person_b)];
    const named = key(link.type, a, b, link.marriage_order);
    if (a === b || kept.has(named)) {
      remove.push(link.id);
      continue;
    }
    kept.add(named);
    move.push({ id: link.id, person_a: a, person_b: b });
  }
  return { move, remove };
}
/** Two marriages of the same two people are one only when they are the same marriage: its order tells them apart. */
const key = (type: string, a: string, b: string, order: number | null) => (MARRIAGE_TYPES.includes(type) ? `m:${[a, b].sort().join(":")}:${order ?? 1}` : `${type}:${a}:${b}`);

/** Rows that point at a person, as `table.column`, moved to the kept record. */
const POINTERS: Array<[string, string]> = [
  ["custom_events", "person_id"],
  ["person_photos", "person_id"],
  ["stories", "person_id"],
  ["person_letters", "person_id"],
  ["person_proposals", "person_id"],
  ["notification_log", "person_id"],
  ["activity_feed", "subject_person_id"],
  ["audit_log", "person_id"],
  ["branches", "root_person_id"],
  ["family_events", "organizer_person_id"],
  ["grave_records", "caretaker_person_id"],
  ["grave_records", "partner_person_id"],
  ["grave_records", "branch_head_person_id"],
];

/** The adapter answers with an error rather than throwing; in a transaction it has to throw, so that all is undone. */
async function must<T extends { error?: string | null }>(step: PromiseLike<T>): Promise<T> {
  const result = await step;
  if (result.error) throw new Error(result.error);
  return result;
}

async function moveRows(tx: DatabaseAdapter, keepId: string, dropId: string) {
  for (const [table, column] of POINTERS) await must(tx.from(table).update({ [column]: keepId }).eq(column, dropId).execute());
  // Rows that may be there only once for a person: those the kept one has already stay with it.
  for (const [table, column, other] of [["family_event_attendees", "person_id", "event_id"], ["person_verifications", "person_id", "verifier_id"]] as const) {
    const { data } = await must(tx.from(table).select(other).eq(column, keepId).execute());
    const taken = ((data ?? []) as Row[]).map((row) => row[other]);
    if (taken.length) await must(tx.from(table).delete().eq(column, dropId).in(other, taken).execute());
    await must(tx.from(table).update({ [column]: keepId }).eq(column, dropId).execute());
  }
  // One chart a person: the kept one's stays, and the other's goes with the record.
  const { data: chart } = await must(tx.from("tuvi_charts").select("id").eq("member_id", keepId).limit(1).execute());
  if ((chart ?? []).length) await must(tx.from("tuvi_charts").delete().eq("member_id", dropId).execute());
  else await must(tx.from("tuvi_charts").update({ member_id: keepId }).eq("member_id", dropId).execute());
  for (const column of ["source_person_id", "target_person_id"] as const) {
    const other = column === "source_person_id" ? "target_person_id" : "source_person_id";
    const { data } = await must(tx.from("family_links").select(other).eq(column, keepId).execute());
    const taken = ((data ?? []) as Row[]).map((row) => row[other]).filter(Boolean);
    if (taken.length) await must(tx.from("family_links").delete().eq(column, dropId).in(other, taken).execute());
    await must(tx.from("family_links").update({ [column]: keepId }).eq(column, dropId).execute());
  }
  // A link of the other to the kept one would now be of the kept one to itself.
  await must(tx.from("family_links").delete().eq("source_person_id", keepId).eq("target_person_id", keepId).execute());
}

/**
 * Makes two records of one person one: what the kept record lacks is taken from
 * the other, the links, photos, days, stories and history of the other are moved
 * to it, and the other is deleted. Nothing is done when something stands in the
 * way, so that no link, grave or account is lost.
 * Whether the caller may edit the family is for the caller of this function to check.
 */
export async function mergePeople(auth: AuthResult, familyId: string, keepId: string, dropId: string): Promise<{ person: Row } | { error: MergeRefusal | "DB_ERROR" }> {
  if (keepId === dropId) return { error: "SAME" };
  const db = getDb(familyId);
  const { data: found } = await db.from("persons").select("*").in("id", [keepId, dropId]).execute();
  const keep = ((found ?? []) as Row[]).find(({ id }) => id === keepId);
  const drop = ((found ?? []) as Row[]).find(({ id }) => id === dropId);
  if (!keep || !drop) return { error: "NOT_FOUND" };

  // An account says it is this person; only its owner or a platform admin moves that.
  const { data: account } = await getDb().from("profiles").select("id").eq("linked_person_id", dropId).limit(1).execute();
  if (account?.length) return { error: "LINKED" };
  const { data: graves } = await db.from("grave_records").select("person_id").in("person_id", [keepId, dropId]).execute();
  if ((graves ?? []).length > 1) return { error: "GRAVES" };
  const { data: linkRows } = await db.from("relationships").select("id, type, person_a, person_b, marriage_order").execute();
  const links = (linkRows ?? []) as Link[];
  const refusal = refusalOf(keepId, dropId, links);
  if (refusal) return { error: refusal };

  const facts = valuesOf(factsFrom(keep, drop));
  let person = keep;
  try {
    await db.transaction(async (tx) => {
      // What the kept record learns is written with the rest, so that a failure leaves both records as they were.
      if (Object.keys(facts).length) person = (await must(tx.from("persons").update(facts).eq("id", keepId).select("*").single())).data as Row;
      const { move, remove } = movedLinks(keepId, dropId, links);
      if (remove.length) await must(tx.from("relationships").delete().in("id", remove).execute());
      for (const { id, person_a, person_b } of move) await must(tx.from("relationships").update({ person_a, person_b }).eq("id", id).execute());
      // One grave a person, and only one of the two has one (checked above).
      if ((graves ?? []).some((grave) => (grave as Row).person_id === dropId)) await must(tx.from("grave_records").update({ person_id: keepId }).eq("person_id", dropId).execute());
      const { data: details } = await must(tx.from("person_details_private").select("*").in("person_id", [keepId, dropId]).execute());
      const [mine, theirs] = [keepId, dropId].map((id) => ((details ?? []) as Row[]).find((row) => row.person_id === id));
      if (theirs && !mine) await must(tx.from("person_details_private").update({ person_id: keepId }).eq("person_id", dropId).execute());
      if (theirs && mine) {
        const filled = Object.fromEntries(Object.entries(theirs).filter(([column, value]) => !["person_id", "created_at", "updated_at"].includes(column) && empty(mine[column]) && !empty(value)));
        if (Object.keys(filled).length) await must(tx.from("person_details_private").update(filled).eq("person_id", keepId).execute());
      }
      await moveRows(tx, keepId, dropId);
      await must(tx.from("persons").delete().eq("id", dropId).execute());
    });
  } catch (error) {
    console.error("[persons] merge failed:", error);
    return { error: "DB_ERROR" };
  }

  // Its history, the caller's other families and the webhooks hear of it only once it is done.
  if (person !== keep) await announceUpdate(auth, keep, person);
  await logAudit(
    { userId: auth.userId, familyId },
    { personId: dropId, personName: drop.full_name, action: "delete", changes: [{ field: "merged_into", before: drop.full_name ?? null, after: keep.full_name ?? null }] },
  );
  return { person };
}
