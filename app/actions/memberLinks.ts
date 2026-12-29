"use server";

import { loadMemberLinks, type MemberLinks } from "@/lib/family/member-details";
import { getPersonPermissions, getScopedDb } from "@/utils/auth/family-access";

/** The grave and relatives of a member, for the window opened from a list. Null when the member is out of reach. */
export async function getMemberLinks(personId: string): Promise<MemberLinks | null> {
  if (!(await getPersonPermissions(personId)).canView) return null;
  const { data } = await (await getScopedDb()).from("persons").select("family_id").eq("id", personId).maybeSingle();
  return data?.family_id ? loadMemberLinks(personId, data.family_id) : null;
}
