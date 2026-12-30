"use server";

import { actionError } from "@/utils/actionError";
import { getDb } from "@/lib/db";
import { getScopedDb } from "@/utils/auth/family-access";
import { getUser } from "@/utils/auth/queries";

export async function getUserPreferences() {
  const user = await getUser();
  if (!user) return null;

  const db = getDb();
  const { data } = await db
    .from("user_preferences")
    .select("*")
    .eq("user_id", user.id)
    .single();
  return data;
}

export async function saveUserPreferences(prefs: {
  default_root_person_id?: string | null;
  default_branch_id?: string | null;
  kinship_region?: string | null;
}) {
  const user = await getUser();
  if (!user) throw new Error(await actionError("notLoggedIn"));

  // The default person and branch must belong to one of the user's families.
  const scoped = await getScopedDb();
  for (const [table, id] of [
    ["persons", prefs.default_root_person_id],
    ["branches", prefs.default_branch_id],
  ] as const) {
    if (!id) continue;
    const { data } = await scoped.from(table).select("id").eq("id", id).maybeSingle();
    if (!data) throw new Error(await actionError("choiceNotFound"));
  }

  const db = getDb();
  const { error } = await db
    .from("user_preferences")
    .upsert({
      user_id: user.id,
      default_root_person_id: prefs.default_root_person_id ?? null,
      default_branch_id: prefs.default_branch_id ?? null,
      kinship_region: ["bac", "trung", "nam"].includes(prefs.kinship_region ?? "") ? prefs.kinship_region : null,
    }, { onConflict: "user_id" })
    .execute();

  if (error) throw new Error(error);
}
