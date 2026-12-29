"use server";

import { revalidatePath } from "next/cache";
import { type BotInput, type BotProblem, type BotView, disconnectBot, saveBot, viewBot } from "@/lib/bot/settings";
import { getDb } from "@/lib/db";
import { getFamilyPermissions, getScopedDb } from "@/utils/auth/family-access";
import { getUser } from "@/utils/auth/queries";

/** The database of the family the branch belongs to, for its admins. */
async function requireBranchAdmin(branchId: string) {
  const [{ data: branch }, user] = await Promise.all([(await getScopedDb()).from("branches").select("family_id").eq("id", String(branchId)).maybeSingle(), getUser()]);
  const familyId = (branch as { family_id?: string | null } | null)?.family_id;
  if (!user || !familyId || !(await getFamilyPermissions(familyId)).isAdmin) throw new Error("Unauthorized");
  return { db: getDb(familyId), userId: user.id };
}

export async function saveBranchBot(branchId: string, input: BotInput): Promise<{ problem: BotProblem } | { view: BotView }> {
  const { db, userId } = await requireBranchAdmin(branchId);
  const problem = await saveBot(db, branchId, userId, {
    token: typeof input.token === "string" ? input.token : undefined,
    chatId: String(input.chatId ?? ""),
    aiEnabled: input.aiEnabled === true,
    prompt: String(input.prompt ?? ""),
  });
  if (problem) return { problem };
  revalidatePath(`/dashboard/settings/branches/${branchId}/bot`);
  return { view: await viewBot(db, branchId) };
}

export async function disconnectBranchBot(branchId: string): Promise<{ view: BotView }> {
  const { db } = await requireBranchAdmin(branchId);
  await disconnectBot(db, branchId);
  revalidatePath(`/dashboard/settings/branches/${branchId}/bot`);
  return { view: await viewBot(db, branchId) };
}
