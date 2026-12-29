import "server-only";
import { getDb } from "@/lib/db";
import { changesOf } from "@/lib/history/changes";
import { checkMemberLimit } from "@/lib/plan";
import type { AuthResult } from "@/utils/api/auth";
import { isFamilyEditor } from "@/utils/api/permissions";
import { logAudit } from "@/utils/auditLog";
import { toPlain } from "@/utils/plain";

// One person often stands in two genealogies: a daughter in her father's and in
// her husband's. Each family keeps its own record, so that its tree, book and
// numbers stay its own, and a link says that both are the same person.

export const SAME_PERSON = "same_person";
const MOST_FOUND = 20;

/** What is true of the person whichever tree they stand in. */
const FACTS = [
  "full_name", "gender", "birth_year", "birth_month", "birth_day", "birth_hour", "death_year", "death_month", "death_day",
  "lunar_birth_year", "lunar_birth_month", "lunar_birth_day", "lunar_birth_is_leap_month",
  "lunar_death_year", "lunar_death_month", "lunar_death_day", "lunar_death_is_leap_month",
  "is_deceased", "other_names", "place_of_birth", "avatar_url", "birth_name", "common_name", "saint_name",
  "religion", "religious_title", "civil_title", "career_description", "marital_status",
  "occupation_detail", "company", "position", "education_level", "school_name", "achievements", "hobbies", "last_words",
];

export interface KinPerson {
  id: string;
  full_name: string;
  gender: string;
  birth_year: number | null;
  death_year: number | null;
  generation: number | null;
}
export interface FoundElsewhere extends KinPerson {
  family: string;
  /** The same person, already in the family that is open. */
  here: KinPerson | null;
  /** People of that name there who may be the same person. */
  namesakes: KinPerson[];
}
export type BringIn = { ok: true; person: KinPerson; added: boolean } | { ok: false; error: "forbidden" | "gone" | "taken" | "full" | "failed" };

const COLUMNS = "id, full_name, gender, birth_year, death_year, generation, family_id";
type Row = KinPerson & { family_id: string };
const brief = ({ id, full_name, gender, birth_year, death_year, generation }: KinPerson): KinPerson => ({ id, full_name, gender, birth_year, death_year, generation });

/** The families besides the open one whose people the caller may change. */
async function otherFamilies(auth: AuthResult): Promise<Map<string, string>> {
  const db = getDb();
  const { data: memberships } = await db.from("family_members").select("family_id, role").eq("user_id", auth.userId).execute();
  const ids = ((memberships ?? []) as Array<{ family_id: string; role: string }>)
    .filter(({ family_id, role }) => family_id !== auth.familyId && isFamilyEditor({ familyId: family_id, userRole: role, profileRole: auth.profileRole }))
    .map(({ family_id }) => family_id);
  if (ids.length === 0) return new Map();
  const { data: families } = await db.from("families").select("id, name").in("id", ids).is("deleted_at", null).execute();
  return new Map(((families ?? []) as Array<{ id: string; name: string }>).map(({ id, name }) => [id, name]));
}

/** For a person, everyone in these families who is the same one, over several links if need be. */
export async function samePeople(familyIds: string[]): Promise<(id: string) => string[]> {
  const next = new Map<string, string[]>();
  if (familyIds.length > 1) {
    const { data } = await getDb()
      .from("family_links")
      .select("source_person_id, target_person_id")
      .eq("connection_type", SAME_PERSON)
      .eq("status", "active")
      .in("source_family_id", familyIds)
      .in("target_family_id", familyIds)
      .execute();
    for (const { source_person_id: a, target_person_id: b } of (data ?? []) as Array<{ source_person_id: string; target_person_id: string }>) {
      next.set(a, [...(next.get(a) ?? []), b]);
      next.set(b, [...(next.get(b) ?? []), a]);
    }
  }
  return (id) => {
    const seen = new Set([id]);
    for (const one of seen) for (const other of next.get(one) ?? []) seen.add(other);
    seen.delete(id);
    return [...seen];
  };
}

/** Finds people by name in the caller's other families. */
export async function findElsewhere(auth: AuthResult, query: string): Promise<FoundElsewhere[]> {
  const wanted = toPlain(query).trim();
  if (!auth.familyId || wanted.length < 2) return [];
  const families = await otherFamilies(auth);
  if (families.size === 0) return [];
  const { data } = await getDb([...families.keys()]).from("persons").select(COLUMNS).order("full_name").execute();
  const found = ((data ?? []) as Row[]).filter(({ full_name }) => toPlain(full_name).includes(wanted)).slice(0, MOST_FOUND);
  if (found.length === 0) return [];
  const [{ data: own }, same] = await Promise.all([getDb(auth.familyId).from("persons").select(COLUMNS).execute(), samePeople([auth.familyId, ...families.keys()])]);
  const here = new Map(((own ?? []) as Row[]).map((person) => [person.id, person]));
  const apart = (a: number | null, b: number | null) => a !== null && b !== null && a !== b;
  return found.map((person) => {
    const known = same(person.id).flatMap((id) => here.get(id) ?? [])[0];
    const namesakes = known
      ? []
      : [...here.values()].filter((one) => toPlain(one.full_name) === toPlain(person.full_name) && !apart(one.birth_year, person.birth_year) && !apart(one.death_year, person.death_year));
    return { ...brief(person), family: families.get(person.family_id) ?? "", here: known ? brief(known) : null, namesakes: namesakes.slice(0, 5).map(brief) };
  });
}

/**
 * Puts a person of another family of the caller into the open one, linked as the
 * same person. `sameAs` names the record there that already is this person.
 */
export async function bringIn(auth: AuthResult, personId: string, sameAs: string | null): Promise<BringIn> {
  const refuse = (error: (BringIn & { ok: false })["error"]): BringIn => ({ ok: false, error });
  const { familyId } = auth;
  if (!familyId || !isFamilyEditor(auth)) return refuse("forbidden");
  const families = await otherFamilies(auth);
  const { data: origin } = families.size ? await getDb([...families.keys()]).from("persons").select("*").eq("id", personId).maybeSingle() : { data: null };
  if (!origin) return refuse("gone");
  const db = getDb(familyId);
  const same = await samePeople([familyId, ...families.keys()]);
  const known = same(personId);
  if (known.length) {
    const { data: here } = await db.from("persons").select(COLUMNS).in("id", known).limit(1).execute();
    if (here?.length) return { ok: true, person: brief(here[0]), added: false };
  }

  let person: Row;
  if (sameAs) {
    const { data: chosen } = await db.from("persons").select(COLUMNS).eq("id", sameAs).maybeSingle();
    if (!chosen) return refuse("gone");
    // One record cannot be two people of one family.
    const others = same(sameAs);
    if (others.length) {
      const { data: clash } = await getDb(origin.family_id).from("persons").select("id").in("id", others).limit(1).execute();
      if (clash?.length) return refuse("taken");
    }
    person = chosen as Row;
  } else {
    if (!(await checkMemberLimit(familyId)).allowed) return refuse("full");
    const values = Object.fromEntries([...FACTS, "privacy_level"].map((field) => [field, origin[field]]));
    const { data: added, error } = await db.from("persons").insert([values]).select("*").single();
    if (error || !added) return refuse("failed");
    person = added as Row;
  }
  const { error } = await getDb()
    .from("family_links")
    .insert({ source_family_id: origin.family_id, source_person_id: personId, target_family_id: familyId, target_person_id: person.id, connection_type: SAME_PERSON, invite_code: crypto.randomUUID(), status: "active" })
    .execute();
  if (error) {
    if (!sameAs) await db.from("persons").delete().eq("id", person.id).execute();
    return refuse("failed");
  }
  if (!sameAs) await logAudit({ userId: auth.userId, familyId }, { personId: person.id, personName: person.full_name, action: "create" });
  return { ok: true, person: brief(person), added: !sameAs };
}

/** Carries what was just corrected about a person to their records in the caller's other families. Never throws: the change itself is saved. */
export async function passOn(auth: AuthResult, before: Record<string, any>, after: Record<string, any>): Promise<void> {
  try {
    const changed = FACTS.filter((field) => JSON.stringify(before[field] ?? null) !== JSON.stringify(after[field] ?? null));
    if (changed.length === 0 || !after.family_id || (auth.familyIds ?? []).length < 2) return;
    const families = [...(await otherFamilies({ ...auth, familyId: after.family_id })).keys()];
    if (families.length === 0) return;
    const ids = (await samePeople([after.family_id, ...families]))(after.id);
    if (ids.length === 0) return;
    const { data: records } = await getDb(families).from("persons").select("*").in("id", ids).execute();
    const values = Object.fromEntries(changed.map((field) => [field, after[field]]));
    for (const record of (records ?? []) as Array<Record<string, any>>) {
      const { data: updated, error } = await getDb(record.family_id).from("persons").update(values).eq("id", record.id).select("*").single();
      if (error || !updated) throw new Error(JSON.stringify(error));
      const changes = changesOf(record, updated);
      if (changes.length) await logAudit({ userId: auth.userId, familyId: record.family_id }, { personId: record.id, personName: updated.full_name, action: "update", changes });
    }
  } catch (error) {
    console.error("[kin] A correction did not reach the other family:", error);
  }
}
