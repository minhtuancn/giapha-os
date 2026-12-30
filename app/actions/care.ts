"use server";

import { revalidatePath } from "next/cache";
import { CARE_PAGE, decideJob, giveJob, markPaid, retireWorker, saveWorker } from "@/lib/care/server";
import { isFamilyStep, readJob, readWorker } from "@/lib/care/values";
import { getActiveFamilyId, getFamilyPermissions } from "@/utils/auth/family-access";
import { getUser } from "@/utils/auth/queries";

type Result = { ok: true } | { ok: false; error: "forbidden" | "failed" | "name" | "bank" | "empty" };

/** Only those who edit the family give out its work. */
async function deciding<T extends Result>(act: (familyId: string, userId: string) => Promise<T | boolean>): Promise<Result> {
  const [user, familyId] = await Promise.all([getUser(), getActiveFamilyId()]);
  if (!user || !familyId || !(await getFamilyPermissions(familyId)).canEdit) return { ok: false, error: "forbidden" };
  const result = await act(familyId, user.id);
  revalidatePath(CARE_PAGE);
  if (typeof result === "object") return result;
  return result ? { ok: true } : { ok: false, error: "failed" };
}

export async function keepWorker(id: string | null, input: Record<string, unknown>): Promise<Result> {
  return deciding(async (familyId) => {
    const worker = readWorker(input ?? {});
    return typeof worker === "string" ? { ok: false, error: worker } : saveWorker(familyId, id ? String(id) : null, worker);
  });
}

export async function dropWorker(id: string): Promise<Result> {
  return deciding((familyId) => retireWorker(familyId, String(id)));
}

export async function askForCare(input: Record<string, unknown>): Promise<Result> {
  return deciding(async (familyId, userId) => {
    const job = readJob(input ?? {});
    return job ? giveJob(familyId, userId, job) : { ok: false, error: "empty" };
  });
}

export async function decideCare(id: string, step: string): Promise<Result> {
  return deciding(async (familyId) => {
    const done = isFamilyStep(step) && (await decideJob(familyId, String(id), step));
    if (done) revalidatePath("/dashboard/graves", "layout");
    return done;
  });
}

export async function noteCarePaid(id: string, paid: boolean): Promise<Result> {
  return deciding((familyId) => markPaid(familyId, String(id), paid === true));
}
