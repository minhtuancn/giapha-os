"use server";

import { revalidatePath } from "next/cache";
import { type Answer, askerIn, decideProposal, proposeChange, withdrawProposal } from "@/lib/proposals/server";
import { getActiveFamilyId, getScopedDb } from "@/utils/auth/family-access";
import { getUser } from "@/utils/auth/queries";

const REFUSED = { ok: false, error: "forbidden" } as const;
const here = async () => askerIn((await getUser())?.id, await getActiveFamilyId());
const done = <T extends { ok: boolean }>(answer: T) => {
  if (answer.ok) revalidatePath("/dashboard", "layout");
  return answer;
};

export async function sendProposal(personId: string, values: Record<string, unknown>, note: string): Promise<Answer> {
  const { data: person } = await (await getScopedDb()).from("persons").select("family_id").eq("id", String(personId)).maybeSingle();
  const who = await askerIn((await getUser())?.id, person?.family_id);
  return who ? done(await proposeChange(who, String(personId), values ?? {}, String(note ?? ""))) : REFUSED;
}

export async function answerProposal(id: string, approve: boolean, reason: string): Promise<Answer> {
  const who = await here();
  return who ? done(await decideProposal(who, String(id), approve === true, String(reason ?? ""))) : REFUSED;
}

export async function takeBackProposal(id: string): Promise<Answer> {
  const who = await here();
  return who ? done(await withdrawProposal(who, String(id))) : REFUSED;
}
