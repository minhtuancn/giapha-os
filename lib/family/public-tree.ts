import { getDb } from "@/lib/db";
import {
  maskPublicPerson,
  PUBLIC_PERSON_COLUMNS,
  PUBLIC_RELATIONSHIP_COLUMNS,
} from "@/lib/family/public-share";
import type { Branch, Person, Relationship } from "@/types";

export interface PublicFamily {
  id: string;
  name: string;
  slug: string;
  description: string | null;
}

/**
 * Families anyone may look at without an account: the samples, and those whose
 * owner listed them as public.
 */
export async function getPublicFamilies(slug?: string): Promise<PublicFamily[]> {
  const db = getDb();
  const { data: listed } = await db
    .from("family_public_profiles")
    .select("family_id, display_name")
    .eq("is_listed_public", true)
    .execute();
  const displayNames = new Map(
    (listed ?? []).map((p: { family_id: string; display_name: string }) => [p.family_id, p.display_name]),
  );

  const find = async (column: "is_demo" | "id") => {
    if (column === "id" && displayNames.size === 0) return [];
    let query = db.from("families").select("id, name, slug, description").eq("status", "active");
    query = column === "id" ? query.in("id", [...displayNames.keys()]) : query.eq("is_demo", true);
    if (slug) query = query.eq("slug", slug);
    const { data } = await query.order("name").execute();
    return (data ?? []) as PublicFamily[];
  };

  const families = [...(await find("is_demo")), ...(await find("id"))];
  return [...new Map(families.map((f) => [f.id, { ...f, name: displayNames.get(f.id) || f.name }])).values()];
}

/** The members of a public family without private details; living people are masked. */
export async function getPublicTree(familyId: string): Promise<{
  persons: Person[];
  relationships: Relationship[];
  branches: Branch[];
}> {
  const db = getDb(familyId);
  const [persons, relationships, branches] = await Promise.all([
    db.from("persons").select(PUBLIC_PERSON_COLUMNS).order("birth_year").order("id").execute(),
    db.from("relationships").select(PUBLIC_RELATIONSHIP_COLUMNS).execute(),
    db.from("branches").select("id, name, color, icon").order("name").execute(),
  ]);
  const error = persons.error ?? relationships.error ?? branches.error;
  if (error) throw new Error(error);
  return {
    persons: ((persons.data ?? []) as Person[]).map(maskPublicPerson),
    relationships: (relationships.data ?? []) as Relationship[],
    branches: (branches.data ?? []) as Branch[],
  };
}
