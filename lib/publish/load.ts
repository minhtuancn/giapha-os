import { getDb } from "@/lib/db";
import { getPublicShare } from "@/lib/family/public-share";
import { getActiveFamilyDb, getActiveFamilyId } from "@/utils/auth/family-access";
import { completeDates } from "@/utils/completeDates";
import type { PublishedLink, PublishedPerson } from "./compose";

const PERSON =
  "id, full_name, gender, birth_year, death_year, is_deceased, is_in_law, generation, birth_order, branch_id, birth_month, birth_day, death_month, death_day, lunar_death_year, lunar_death_day, lunar_death_month, lunar_death_is_leap_month, place_of_birth, other_names";

/** What a publication of the active family is made from. */
export async function loadPublication() {
  const familyId = await getActiveFamilyId();
  const db = await getActiveFamilyDb();
  const [persons, links, branches, graves, cemeteries, family, share] = await Promise.all([
    db.from("persons").select(PERSON).execute(),
    db.from("relationships").select("type, person_a, person_b, marriage_order").execute(),
    db.from("branches").select("id, name").order("name").execute(),
    db.from("grave_records").select("person_id, partner_person_id, cemetery_id, cemetery_name, cemetery_address").execute(),
    db.from("cemeteries").select("id, name").execute(),
    familyId ? getDb().from("families").select("name").eq("id", familyId).maybeSingle() : { data: null, error: null },
    familyId ? getPublicShare(familyId) : null,
  ]);
  for (const { error } of [persons, links, branches, graves, cemeteries, family]) if (error) throw error;
  const cemeteryNames = new Map((cemeteries.data ?? []).map(({ id, name }) => [id, name as string]));
  const places = new Map<string, string>();
  for (const grave of graves.data ?? []) {
    const place = [grave.cemetery_name?.trim() || cemeteryNames.get(grave.cemetery_id), grave.cemetery_address?.trim()].filter(Boolean).join(", ");
    if (place) for (const id of [grave.partner_person_id, grave.person_id]) if (id) places.set(id, place);
  }
  return {
    // An anniversary is printed by the lunar calendar, also when only the solar day is known.
    persons: (persons.data ?? []).map((person) => ({ ...completeDates(person), resting_place: places.get(person.id) ?? null })) as unknown as PublishedPerson[],
    links: (links.data ?? []) as PublishedLink[],
    branches: (branches.data ?? []) as { id: string; name: string }[],
    familyName: (family.data?.name as string | undefined) ?? "",
    sharePath: share?.enabled && share.token ? `/public/${share.token}/tree` : null,
  };
}
