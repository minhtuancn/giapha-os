"use server";

import { revalidatePath } from "next/cache";
import { extendPlan } from "@/lib/payment/plans";
import { decideTransfer, getReceiver, openTransfer, saveReceiver, saySent, type Transfer } from "@/lib/payment/transfers";
import { readReceiver, readSupport } from "@/lib/payment/values";
import { getFamilyPermissions } from "@/utils/auth/family-access";
import { getIsSuperAdmin, getUser } from "@/utils/auth/queries";

type Refusal = { ok: false; error: "forbidden" | "failed" | "waiting" | "amount" | "bank" | "date" };
type Result = { ok: true } | Refusal;
const REFUSED: Refusal = { ok: false, error: "forbidden" };
const answer = (done: boolean): Result => (done ? { ok: true } : { ok: false, error: "failed" });

/** Begins a transfer: for a year of Pro of a family one belongs to, or in support of the project. */
export async function beginTransfer(wanted: { familyId: string } | { amount: number; note: string; name: string }): Promise<{ ok: true; transfer: Transfer } | Refusal> {
  const user = await getUser();
  if (!user || !(await getReceiver())) return REFUSED;
  let transfer: Transfer | "waiting";
  if ("familyId" in wanted) {
    const familyId = String(wanted.familyId);
    if (!(await getFamilyPermissions(familyId)).canView) return REFUSED;
    transfer = await openTransfer(user.id, { familyId });
  } else {
    const support = readSupport(wanted);
    if (!support) return { ok: false, error: "amount" };
    transfer = await openTransfer(user.id, support);
  }
  return transfer === "waiting" ? { ok: false, error: "waiting" } : { ok: true, transfer };
}

export async function tellSent(id: string): Promise<Result> {
  const user = await getUser();
  if (!user) return REFUSED;
  const done = await saySent(user.id, String(id));
  revalidatePath("/dashboard/plan");
  return answer(done);
}

/** What only the operator of the site does. */
async function operating(act: (userId: string) => Promise<Result>): Promise<Result> {
  const user = await getUser();
  if (!user || !(await getIsSuperAdmin())) return REFUSED;
  const result = await act(user.id);
  revalidatePath("/admin/subscriptions");
  return result;
}

export async function decidePayment(id: string, received: boolean): Promise<Result> {
  return operating(async (userId) => answer(await decideTransfer(userId, String(id), received === true)));
}

export async function keepReceiver(input: Record<string, unknown>): Promise<Result> {
  return operating(async () => {
    const receiver = readReceiver(input ?? {});
    return receiver ? answer(await saveReceiver(receiver)) : { ok: false, error: "bank" };
  });
}

/** Pro until a day (null: without end), or no longer. */
export async function setPlan(familyId: string, plan: "pro" | "free", until: string | null): Promise<Result> {
  return operating(async () => {
    if (until !== null && !/^\d{4}-\d{2}-\d{2}$/.test(until)) return { ok: false, error: "date" };
    return answer(await extendPlan(String(familyId), plan === "pro" ? "pro" : "free", until));
  });
}
