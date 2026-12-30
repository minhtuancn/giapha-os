"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import { type Answer, askerIn, claimPerson } from "@/lib/proposals/server";
import { actionError } from "@/utils/actionError";
import { getScopedDb } from "@/utils/auth/family-access";
import { getUser } from "@/utils/auth/queries";

const text = (value: unknown, longest: number) => String(value ?? "").trim().slice(0, longest);

/** The name and phone number of the signed-in person. */
export async function updateMyProfile(given: { full_name: string; phone_number: string }): Promise<{ error?: string }> {
  const user = await getUser();
  if (!user) return { error: await actionError("notLoggedIn") };
  const phone = text(given.phone_number, 30);
  if (phone && !/^\+?[\d\s().-]{6,}$/.test(phone)) return { error: await actionError("invalidPhone") };
  const { error } = await getDb()
    .from("profiles")
    .update({ full_name: text(given.full_name, 200) || null, phone_number: phone || null, updated_at: new Date().toISOString() })
    .eq("id", user.id)
    .execute();
  if (error) return { error: await actionError("saveFailed") };
  revalidatePath("/dashboard", "layout");
  return {};
}

/** "This is me", in whichever of their families the person belongs to. */
export async function claimMyself(personId: string): Promise<Answer<{ linked: boolean }>> {
  const { data: person } = await (await getScopedDb()).from("persons").select("family_id").eq("id", String(personId)).maybeSingle();
  const who = await askerIn((await getUser())?.id, person?.family_id);
  if (!who) return { ok: false, error: "forbidden" };
  const answer = await claimPerson(who, String(personId));
  if (answer.ok) revalidatePath("/dashboard", "layout");
  return answer;
}

/** "This is not me": also takes back what is still waiting for an answer. */
export async function leavePerson(): Promise<{ error?: string }> {
  const user = await getUser();
  if (!user) return { error: await actionError("notLoggedIn") };
  const db = getDb();
  const [linked, waiting] = await Promise.all([
    db.from("profiles").update({ linked_person_id: null, updated_at: new Date().toISOString() }).eq("id", user.id).execute(),
    db.from("person_proposals").delete().eq("user_id", user.id).eq("kind", "self").eq("status", "pending").execute(),
  ]);
  if (linked.error || waiting.error) return { error: await actionError("saveFailed") };
  revalidatePath("/dashboard", "layout");
  return {};
}
