// Family scope and permissions for server components and server actions: the
// counterpart of `verifyAuth` + `tenantScope` in API routes.

import { cache } from "react";
import { cookies } from "next/headers";
import { getDb } from "@/lib/db";
import { isFamilyAdmin, isFamilyEditor } from "@/utils/api/permissions";
import { getProfile, getUser } from "./queries";

interface Membership {
  family_id: string;
  role: string;
}

const getMemberships = cache(async (): Promise<Membership[]> => {
  const user = await getUser();
  if (!user) return [];
  const { data } = await getDb()
    .from("family_members")
    .select("family_id, role")
    .eq("user_id", user.id)
    .execute();
  return (data ?? []) as Membership[];
});

export interface FamilyPermissions {
  canView: boolean;
  canEdit: boolean;
  isAdmin: boolean;
}

const NO_ACCESS: FamilyPermissions = { canView: false, canEdit: false, isAdmin: false };

/** The family picked in the switcher, if the user still belongs to it. */
export async function getActiveFamilyId(): Promise<string | undefined> {
  const memberships = await getMemberships();
  const selected = (await cookies()).get("current_family_id")?.value;
  return memberships.find((m) => m.family_id === selected)?.family_id
    ?? memberships[0]?.family_id;
}

/** Every family the user belongs to. */
export async function getFamilyIds(): Promise<string[]> {
  return (await getMemberships()).map((m) => m.family_id);
}

/** Database confined to every family the user belongs to. For records opened by id. */
export async function getScopedDb() {
  return getDb(await getFamilyIds());
}

/** Database confined to the active family. For pages that list family data. */
export async function getActiveFamilyDb() {
  const familyId = await getActiveFamilyId();
  return getDb(familyId ? [familyId] : []);
}

/**
 * What the user may do in a family (default: the active one). Someone who is
 * not a member may do nothing there, whatever their platform role is.
 */
export async function getFamilyPermissions(
  familyId?: string | null,
): Promise<FamilyPermissions> {
  const target = familyId ?? (await getActiveFamilyId());
  const membership = (await getMemberships()).find((m) => m.family_id === target);
  if (!membership) return NO_ACCESS;

  const profile = await getProfile();
  const caller = {
    familyId: membership.family_id,
    userRole: membership.role,
    profileRole: profile?.role ?? "member",
  };
  return { canView: true, canEdit: isFamilyEditor(caller), isAdmin: isFamilyAdmin(caller) };
}

/** Permissions in the family that owns a person; none when out of reach. */
export async function getPersonPermissions(personId: string) {
  const { data: person } = await (await getScopedDb())
    .from("persons")
    .select("family_id")
    .eq("id", personId)
    .maybeSingle();
  if (!person?.family_id) return NO_ACCESS;
  return getFamilyPermissions(person.family_id);
}
