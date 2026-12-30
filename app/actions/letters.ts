"use server";

import { revalidatePath } from "next/cache";
import { changeLetter, writeLetter } from "@/lib/letters/letters";
import { getFamilyIds, getScopedDb } from "@/utils/auth/family-access";
import { getUser } from "@/utils/auth/queries";

type Result = { ok: boolean };
const done = (personId: string, ok: boolean): Result => {
  if (ok) revalidatePath(`/dashboard/members/${personId}/letters`);
  return { ok };
};

export async function sendLetter(personId: string, body: string, shared: boolean): Promise<Result> {
  const user = await getUser();
  if (!user) return { ok: false };
  const { data: person } = await (await getScopedDb()).from("persons").select("family_id").eq("id", String(personId)).maybeSingle();
  return done(personId, Boolean(person?.family_id) && (await writeLetter(person!.family_id, personId, user.id, String(body ?? ""), shared === true)));
}

export async function shareLetter(personId: string, id: string, shared: boolean): Promise<Result> {
  const user = await getUser();
  return done(personId, Boolean(user) && (await changeLetter(await getFamilyIds(), String(id), user!.id, { shared: shared === true })));
}

export async function deleteLetter(personId: string, id: string): Promise<Result> {
  const user = await getUser();
  return done(personId, Boolean(user) && (await changeLetter(await getFamilyIds(), String(id), user!.id, "delete")));
}
