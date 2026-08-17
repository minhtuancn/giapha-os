import { getDb } from "@/lib/db";

/**
 * Activate the Pro plan for a family (used by the VNPay return + IPN flows
 * after a successful payment). Upserts the family's subscription row and
 * also mirrors the legacy family_settings.plan_tier for lib/plan.
 */
export async function activateProPlan(familyId: string): Promise<{ ok: boolean; error?: string }> {
  const db = getDb(familyId);
  const expires = new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString();

  const { data: existing } = await db
    .from("subscriptions")
    .select("id")
    .eq("family_id", familyId)
    .maybeSingle();

  let error: unknown = null;
  if (existing) {
    const res = await db
      .from("subscriptions")
      .update({
        plan: "pro",
        is_active: true,
        expires_at: expires,
        updated_at: new Date().toISOString(),
      })
      .eq("family_id", familyId)
      .execute();
    error = res.error;
  } else {
    const res = await db
      .from("subscriptions")
      .insert([{ family_id: familyId, plan: "pro", is_active: true, expires_at: expires }])
      .execute();
    error = res.error;
  }
  if (error) return { ok: false, error: "subscription update failed" };

  // Mirror legacy global family_settings.plan_tier (used as fallback).
  const { data: tier } = await db
    .from("family_settings")
    .select("id")
    .eq("setting_key", "plan_tier")
    .maybeSingle();
  if (tier) {
    await db
      .from("family_settings")
      .update({ setting_value: "pro" })
      .eq("setting_key", "plan_tier")
      .execute();
  } else {
    await db
      .from("family_settings")
      .insert([{ setting_key: "plan_tier", setting_value: "pro" }])
      .execute();
  }
  return { ok: true };
}
