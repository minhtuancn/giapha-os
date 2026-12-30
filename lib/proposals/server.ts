import "server-only";
import { getDb } from "@/lib/db";
import { updatePerson } from "@/lib/persons/update";
import { getAccountNames } from "@/utils/accountNames";
import type { AuthResult } from "@/utils/api/auth";
import { isFamilyEditor } from "@/utils/api/permissions";
import { toPlain } from "@/utils/plain";
import { changedValues, type Line, linesOf, type Values, withCalendars } from "./fields";

// Members do not write into the genealogy. They say what should be different,
// or which person they are, and whoever may edit the family decides.

/** Someone signed in, in one of their families. */
export interface Asker {
  userId: string;
  familyId: string;
  familyIds: string[];
  role: string;
  profileRole: string;
}
export type Refusal = "forbidden" | "invalid" | "unchanged" | "taken" | "deceased" | "too_many" | "decided" | "failed";
export type Answer<T = object> = ({ ok: true } & T) | { ok: false; error: Refusal };

export interface Proposal {
  id: string;
  kind: "edit" | "self";
  status: "pending" | "approved" | "rejected";
  person: { id: string; name: string; birthYear: number | null };
  by: string | null;
  at: string;
  note: string;
  reason: string;
  lines: Line[];
}

/** A person can wait for so many answers at a time. */
const MOST_PENDING = 30;
const DECIDED_SHOWN = 30;
const NOTE = 1000;
const no = (error: Refusal) => ({ ok: false, error }) as const;

const authOf = (who: Asker): AuthResult => ({ valid: true, userId: who.userId, userRole: who.role, profileRole: who.profileRole, familyId: who.familyId, familyIds: who.familyIds });
export const mayDecide = (who: Asker) => isFamilyEditor(authOf(who));

/** The person asking, in a family they belong to; null for anyone else. */
export async function askerIn(userId: string | undefined, familyId: string | null | undefined): Promise<Asker | null> {
  if (!userId || !familyId) return null;
  const db = getDb();
  const [{ data: memberships }, { data: profile }] = await Promise.all([
    db.from("family_members").select("family_id, role").eq("user_id", userId).execute(),
    db.from("profiles").select("role, is_active").eq("id", userId).maybeSingle(),
  ]);
  const rows = (memberships ?? []) as Array<{ family_id: string; role: string }>;
  const own = rows.find((row) => row.family_id === familyId);
  if (!own || !profile?.is_active) return null;
  return { userId, familyId, familyIds: rows.map((row) => row.family_id), role: own.role, profileRole: profile.role ?? "member" };
}

/** In the language of the notifications already sent; the bell shows them as they are. */
async function tell(userIds: string[], title: string, body: string, link: string) {
  if (!userIds.length) return;
  const { error } = await getDb().from("notifications").insert(userIds.map((user_id) => ({ user_id, title, body, type: "person_proposal", link }))).execute();
  if (error) console.error("[proposals] Nobody was told:", error);
}

async function deciders(familyId: string, except: string): Promise<string[]> {
  const { data } = await getDb().from("family_members").select("user_id").eq("family_id", familyId).in("role", ["owner", "admin", "editor"]).execute();
  return ((data ?? []) as Array<{ user_id: string }>).map((row) => row.user_id).filter((id) => id !== except);
}

const personIn = async (familyId: string, personId: string) =>
  (await getDb(familyId).from("persons").select("*").eq("id", personId).maybeSingle()).data as Record<string, any> | null;

async function send(who: Asker, person: Record<string, any>, kind: Proposal["kind"], values: Values, note: string): Promise<Answer> {
  const db = getDb(who.familyId);
  const { data: waiting } = await db.from("person_proposals").select("id, person_id, kind").eq("user_id", who.userId).eq("status", "pending").execute();
  const mine = (waiting ?? []) as Array<{ id: string; person_id: string; kind: string }>;
  // Someone is one person; and the newest wish about a record counts.
  const replaced = mine.filter((row) => row.kind === kind && (kind === "self" || row.person_id === person.id)).map((row) => row.id);
  if (mine.length - replaced.length >= MOST_PENDING) return no("too_many");
  if (replaced.length) await db.from("person_proposals").delete().in("id", replaced).execute();
  const { error } = await db
    .from("person_proposals")
    .insert({
      family_id: who.familyId, person_id: person.id, user_id: who.userId, kind, values, note: note.trim().slice(0, NOTE),
      before: Object.fromEntries(Object.keys(values).map((key) => [key, person[key] ?? null])),
    })
    .execute();
  if (error) return no("failed");
  const name = (await getAccountNames([who.userId])).get(who.userId) ?? "Một thành viên";
  await tell(
    await deciders(who.familyId, who.userId),
    kind === "self" ? "Có người nhận hồ sơ của mình" : "Có đề xuất sửa hồ sơ",
    kind === "self" ? `${name} cho biết mình là ${person.full_name}.` : `${name} đề xuất sửa hồ sơ của ${person.full_name}.`,
    "/dashboard/proposals",
  );
  return { ok: true };
}

/** A correction to someone's record, from a member who may not edit it. */
export async function proposeChange(who: Asker, personId: string, given: Record<string, unknown>, note: string): Promise<Answer> {
  const person = await personIn(who.familyId, personId);
  if (!person) return no("forbidden");
  const values = changedValues(given, person);
  if (!values) return no("invalid");
  if (!Object.keys(values).length && !note.trim()) return no("unchanged");
  return send(who, person, "edit", values, note);
}

/** The account that belongs to a person, other than the one asking. */
async function takenBy(personId: string, userId: string): Promise<boolean> {
  const { data } = await getDb().from("profiles").select("id").eq("linked_person_id", personId).neq("id", userId).neq("account_status", "deleted").limit(1).execute();
  return (data ?? []).length > 0;
}

async function link(userId: string, personId: string): Promise<boolean> {
  const { error } = await getDb().from("profiles").update({ linked_person_id: personId, updated_at: new Date().toISOString() }).eq("id", userId).execute();
  return !error;
}

/** "This is me": at once for whoever may edit the family, after a look by them for everyone else. */
export async function claimPerson(who: Asker, personId: string, note = ""): Promise<Answer<{ linked: boolean }>> {
  const person = await personIn(who.familyId, personId);
  if (!person) return no("forbidden");
  if (person.is_deceased) return no("deceased");
  if (await takenBy(person.id, who.userId)) return no("taken");
  if (mayDecide(who)) return (await link(who.userId, person.id)) ? { ok: true, linked: true } : no("failed");
  const sent = await send(who, person, "self", {}, note);
  return sent.ok ? { ok: true, linked: false } : sent;
}

export async function decideProposal(who: Asker, id: string, approve: boolean, reason: string): Promise<Answer> {
  if (!mayDecide(who)) return no("forbidden");
  const db = getDb(who.familyId);
  const { data: proposal } = await db.from("person_proposals").select("*").eq("id", id).maybeSingle();
  if (!proposal) return no("forbidden");
  const decision = { status: approve ? "approved" : "rejected", reason: reason.trim().slice(0, NOTE), decided_by: who.userId, decided_at: new Date().toISOString() };
  // Taken by whoever is first; two people deciding at once must not both write.
  const { count, error } = await db.from("person_proposals").update(decision).in("id", [id]).eq("status", "pending").execute();
  if (error) return no("failed");
  if (count !== 1) return no("decided");

  const person = await personIn(who.familyId, proposal.person_id);
  if (approve) {
    let refused: Refusal | null = person ? null : "failed";
    if (person && proposal.kind === "self") {
      const stillMember = await askerIn(proposal.user_id, who.familyId);
      refused = !stillMember ? "forbidden" : (await takenBy(person.id, proposal.user_id)) ? "taken" : (await link(proposal.user_id, person.id)) ? null : "failed";
    } else if (person && Object.keys(proposal.values ?? {}).length) {
      const saved = await updatePerson(authOf(who), person, withCalendars(proposal.values as Values, person));
      if ("error" in saved) refused = "failed";
    }
    if (refused) {
      await db.from("person_proposals").update({ status: "pending", decided_by: null, decided_at: null, reason: "" }).eq("id", id).execute();
      return no(refused);
    }
  }
  const about = proposal.kind === "self" ? `Bạn là ${person?.full_name ?? ""}` : `Đề xuất sửa hồ sơ của ${person?.full_name ?? ""}`;
  await tell([proposal.user_id], approve ? "Đề xuất đã được duyệt" : "Đề xuất chưa được duyệt", [`${about}.`, decision.reason].filter(Boolean).join(" "), "/dashboard/proposals");
  return { ok: true };
}

export async function withdrawProposal(who: Asker, id: string): Promise<Answer> {
  const { error } = await getDb(who.familyId).from("person_proposals").delete().eq("id", id).eq("user_id", who.userId).eq("status", "pending").execute();
  return error ? no("failed") : { ok: true };
}

/** What waits for a decision and what was decided: all of the family for editors, their own for others. */
export async function proposalsFor(who: Asker): Promise<{ toDecide: Proposal[]; mine: Proposal[]; decided: Proposal[] }> {
  const db = getDb(who.familyId);
  const decides = mayDecide(who);
  const list = (pending: boolean) => {
    const query = db.from("person_proposals").select("*, person:persons(*)");
    const some = pending ? query.eq("status", "pending") : query.neq("status", "pending");
    return (decides ? some : some.eq("user_id", who.userId)).order("created_at", { ascending: false }).limit(pending ? 200 : DECIDED_SHOWN).execute();
  };
  const [{ data: pending }, { data: past }] = await Promise.all([list(true), list(false)]);
  const rows = [...(pending ?? []), ...(past ?? [])] as Array<Record<string, any>>;
  const names = await getAccountNames(rows.map((row) => row.user_id));
  const shown = rows.map((row): Proposal & { userId: string } => ({
    id: row.id, kind: row.kind, status: row.status, userId: row.user_id,
    person: { id: row.person_id, name: row.person?.full_name ?? "", birthYear: row.person?.birth_year ?? null },
    by: names.get(row.user_id) ?? null, at: row.created_at, note: row.note, reason: row.reason,
    // Decided ones show what the record said then.
    lines: linesOf(row.values ?? {}, row.status === "pending" ? row.person ?? {} : { ...row.person, ...row.before }),
  }));
  const strip = (list: typeof shown) => list.map(({ userId: _userId, ...proposal }) => proposal);
  const open = shown.filter((proposal) => proposal.status === "pending");
  return {
    toDecide: decides ? strip(open) : [],
    mine: decides ? [] : strip(open),
    decided: strip(shown.filter((proposal) => proposal.status !== "pending")),
  };
}

export const countWaiting = async (who: Asker): Promise<number> =>
  mayDecide(who) ? (await getDb(who.familyId).from("person_proposals").select("id", { count: "exact", head: true }).eq("status", "pending").execute()).count ?? 0 : 0;

export interface Candidate {
  id: string;
  name: string;
  birthYear: number | null;
  hint: string | null;
}
export interface Self {
  /** The person this account is, in any family. */
  person: { id: string; name: string } | null;
  /** The person it said to be, while nobody has answered. */
  waiting: string | null;
  /** The living without an account; those with the name of the account first. */
  people: Candidate[];
  likely: string[];
}

/** For "is this you?": who the account is, or could be, in the family. */
export async function whoAmI(who: Asker): Promise<Self> {
  const db = getDb(who.familyId);
  const [{ data: profile }, { data: claims }] = await Promise.all([
    getDb().from("profiles").select("full_name, linked_person_id").eq("id", who.userId).maybeSingle(),
    db.from("person_proposals").select("person:persons(full_name)").eq("user_id", who.userId).eq("kind", "self").eq("status", "pending").limit(1).execute(),
  ]);
  const waiting = (claims as Array<{ person: { full_name: string } | null }> | null)?.[0]?.person?.full_name ?? null;
  if (profile?.linked_person_id) {
    const { data: person } = await getDb(who.familyIds).from("persons").select("id, full_name").eq("id", profile.linked_person_id).maybeSingle();
    if (person) return { person: { id: person.id, name: person.full_name }, waiting, people: [], likely: [] };
  }
  const [{ data: persons }, { data: links }, { data: accounts }] = await Promise.all([
    db.from("persons").select("id, full_name, birth_year, is_deceased").order("full_name").execute(),
    db.from("relationships").select("person_a, person_b").in("type", ["biological_child", "adopted_child", "parent_child"]).execute(),
    getDb().from("profiles").select("linked_person_id").not("linked_person_id", "is", null).neq("account_status", "deleted").execute(),
  ]);
  const rows = (persons ?? []) as Array<{ id: string; full_name: string; birth_year: number | null; is_deceased: boolean }>;
  const names = new Map(rows.map((row) => [row.id, row.full_name]));
  const taken = new Set(((accounts ?? []) as Array<{ linked_person_id: string }>).map((row) => row.linked_person_id));
  const parents = new Map<string, string[]>();
  for (const { person_a, person_b } of (links ?? []) as Array<{ person_a: string; person_b: string }>) {
    const name = names.get(person_a);
    if (name) parents.set(person_b, [...(parents.get(person_b) ?? []), name]);
  }
  const people = rows
    .filter((row) => !row.is_deceased && !taken.has(row.id))
    .map((row) => ({ id: row.id, name: row.full_name, birthYear: row.birth_year, hint: parents.get(row.id)?.join(", ") ?? null }));
  const own = toPlain(profile?.full_name ?? "").trim();
  return { person: null, waiting, people, likely: own ? people.filter(({ name }) => toPlain(name).trim() === own).map(({ id }) => id).slice(0, 5) : [] };
}
