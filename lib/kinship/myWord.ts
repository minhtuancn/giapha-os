import "server-only";

import { getDb } from "@/lib/db";
import { computeKinship, type PersonNode, type RelEdge } from "@/utils/kinshipHelpers";
import { kinshipTermsFor } from "./terms";

/** What the owner of this account calls a person of the family ("ông nội"), or null when they are not related or nobody knows who the account is. */
export async function myWordFor(familyId: string, userId: string, personId: string): Promise<string | null> {
  const { data: profile } = await getDb().from("profiles").select("linked_person_id").eq("id", userId).maybeSingle();
  const me = (profile as { linked_person_id?: string | null } | null)?.linked_person_id;
  if (!me || me === personId) return null;
  const db = getDb(familyId);
  const [{ data: persons }, { data: links }, terms] = await Promise.all([
    db.from("persons").select("id, full_name, gender, birth_year, birth_order, generation, is_in_law").execute(),
    db.from("relationships").select("type, person_a, person_b").execute(),
    kinshipTermsFor(familyId, userId),
  ]);
  const people = (persons ?? []) as PersonNode[];
  const [from, to] = [me, personId].map((id) => people.find((person) => person.id === id));
  if (!from || !to) return null;
  const found = computeKinship(from, to, people, (links ?? []) as RelEdge[], terms);
  return found && found.distance > 0 ? found.aCallsB.trim().toLocaleLowerCase("vi") || null : null;
}
