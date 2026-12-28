import { getDb } from "@/lib/db";
import { getPublicShare } from "@/lib/family/public-share";
import { getActiveFamilyDb, getActiveFamilyId } from "@/utils/auth/family-access";
import type { PublishedLink, PublishedPerson } from "./compose";

const PERSON =
  "id, full_name, gender, birth_year, death_year, is_deceased, is_in_law, generation, birth_order, branch_id, lunar_death_day, lunar_death_month, place_of_birth";

/** What a publication of the active family is made from. */
export async function loadPublication() {
  const familyId = await getActiveFamilyId();
  const db = await getActiveFamilyDb();
  const [persons, links, branches, family, share] = await Promise.all([
    db.from("persons").select(PERSON).execute(),
    db.from("relationships").select("type, person_a, person_b, marriage_order").execute(),
    db.from("branches").select("id, name").order("name").execute(),
    familyId ? getDb().from("families").select("name").eq("id", familyId).maybeSingle() : { data: null, error: null },
    familyId ? getPublicShare(familyId) : null,
  ]);
  for (const { error } of [persons, links, branches, family]) if (error) throw error;
  return {
    persons: (persons.data ?? []) as PublishedPerson[],
    links: (links.data ?? []) as PublishedLink[],
    branches: (branches.data ?? []) as { id: string; name: string }[],
    familyName: (family.data?.name as string | undefined) ?? "",
    sharePath: share?.enabled && share.token ? `/public/${share.token}/tree` : null,
  };
}
