import "server-only";
import { getDb } from "@/lib/db";

/** The plan the operator gives a family by hand; `until` is a day in Viet Nam, the last one it holds. */
export async function extendPlan(familyId: string, plan: "pro" | "free", until: string | null): Promise<boolean> {
  const end = until ? new Date(`${until}T23:59:59+07:00`) : null;
  if (end && Number.isNaN(end.getTime())) return false;
  const values = { plan, is_active: true, expires_at: plan === "pro" ? (end?.toISOString() ?? null) : null, updated_at: new Date().toISOString() };
  const { error } = await getDb().from("subscriptions").upsert({ family_id: familyId, ...values }, { onConflict: "family_id" }).execute();
  return !error;
}
