import { getDistinctCemeteryNames } from "@/app/dashboard/members/[id]/grave/actions";
import type { GraveRecord } from "@/types";
import { samePeople } from "@/lib/family/kin";
import { getFamilyIds, getFamilyPermissions, getScopedDb } from "@/utils/auth/family-access";

export interface MemberLinks {
  grave: GraveRecord | null;
  /** The tomb of someone else this member lies in, or will. */
  sharedGrave: { id: string; owner: string; cemetery: string | null } | null;
  persons: Array<{ id: string; full_name: string }>;
  relationships: Array<{ id?: string; type?: string; person_a: string; person_b: string }>;
  cemeteryNames: string[];
  /** The same person in other families of the reader. */
  elsewhere: Array<{ id: string; family: string }>;
}

/** What a profile shows besides the person: their grave and their relatives. The page and the window opened from lists use the same. */
export async function loadMemberLinks(personId: string, familyId: string): Promise<MemberLinks> {
  const db = await getScopedDb();
  const [{ canEdit }, own, beside, relationships] = await Promise.all([
    getFamilyPermissions(familyId),
    db.from("grave_records").select("*").eq("person_id", personId).maybeSingle(),
    db.from("grave_records").select("id, person_id, cemetery_name").eq("partner_person_id", personId).limit(1).execute(),
    db.from("relationships").select("id, type, person_a, person_b").or(`person_a.eq.${personId},person_b.eq.${personId}`).execute(),
  ]);
  if (own.error || beside.error || relationships.error) throw new Error("Failed to load the member");
  const tomb = beside.data?.[0];
  const { data: owner } = tomb ? await db.from("persons").select("full_name").eq("id", tomb.person_id).maybeSingle() : { data: null };
  const links = relationships.data ?? [];
  // Editors choose a caretaker among everyone; readers only need the names of the relatives.
  const everyone = db.from("persons").select("id, full_name").eq("family_id", familyId);
  const relatives = [...new Set(links.flatMap(({ person_a, person_b }) => [person_a, person_b]))];
  const [persons, cemeteryNames] = await Promise.all([
    (canEdit ? everyone : everyone.in("id", relatives)).order("full_name").execute(),
    canEdit ? getDistinctCemeteryNames() : [],
  ]);
  const same = (await samePeople(await getFamilyIds()))(personId);
  const { data: records } = same.length ? await db.from("persons").select("id, family_id").in("id", same).execute() : { data: [] };
  const { data: families } = records?.length ? await db.from("families").select("id, name").in("id", records.map((one: { family_id: string }) => one.family_id)).is("deleted_at", null).execute() : { data: [] };
  const familyName = new Map((families ?? []).map(({ id, name }: { id: string; name: string }) => [id, name]));
  return {
    elsewhere: (records ?? []).flatMap((one: { id: string; family_id: string }) => (familyName.has(one.family_id) ? [{ id: one.id, family: familyName.get(one.family_id)! as string }] : [])),
    grave: (own.data as GraveRecord | null) ?? null,
    sharedGrave: tomb && owner ? { id: tomb.id, owner: owner.full_name, cemetery: tomb.cemetery_name } : null,
    persons: persons.data ?? [],
    relationships: links,
    cemeteryNames,
  };
}
