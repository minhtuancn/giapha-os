import { getDb } from "@/lib/db";
import { FREE_LIMITS, PRO_FEATURES, type PlanTier, type ProFeature } from "./limits";

export interface Plan {
  tier: PlanTier;
  /** When Pro ends; null when free, or when an administrator set no end. */
  expiresAt: string | null;
}

/**
 * The plan of a family, from its subscription. A family without one falls back
 * to the deployment-wide family_settings.plan_tier, then to "free".
 */
export async function getPlan(familyId?: string): Promise<Plan> {
  const db = getDb(familyId);
  if (familyId) {
    const { data } = await db
      .from("subscriptions")
      .select("plan, is_active, expires_at")
      .eq("family_id", familyId)
      .maybeSingle();
    const subscription = data as { plan: string; is_active: boolean | null; expires_at: string | null } | null;
    if (subscription) {
      const { expires_at: expiresAt } = subscription;
      const running = subscription.is_active !== false && (!expiresAt || new Date(expiresAt) > new Date());
      return subscription.plan === "pro" && running
        ? { tier: "pro", expiresAt: expiresAt ?? null }
        : { tier: "free", expiresAt: null };
    }
  }
  const { data } = await db
    .from("family_settings")
    .select("setting_value")
    .eq("setting_key", "plan_tier")
    .maybeSingle();
  const tier = (data as { setting_value?: string } | null)?.setting_value === "pro" ? "pro" : "free";
  return { tier, expiresAt: null };
}

export async function getPlanTier(familyId?: string): Promise<PlanTier> {
  return (await getPlan(familyId)).tier;
}

export async function checkMemberLimit(
  familyId?: string,
): Promise<{ allowed: boolean; current: number; max: number }> {
  const tier = await getPlanTier(familyId);
  if (tier === "pro") return { allowed: true, current: 0, max: Infinity };
  const db = getDb(familyId);
  const { count, error } = await db
    .from("persons")
    .select("id", { count: "exact", head: true })
    .execute();
  if (error) {
    console.error("Failed to count members:", error);
    return { allowed: false, current: 0, max: FREE_LIMITS.maxMembers };
  }
  const current = count ?? 0;
  return { allowed: current < FREE_LIMITS.maxMembers, current, max: FREE_LIMITS.maxMembers };
}

export async function checkGenerationLimit(
  generation: number,
  familyId?: string,
): Promise<{ allowed: boolean; max: number }> {
  const tier = await getPlanTier(familyId);
  if (tier === "pro") return { allowed: true, max: Infinity };
  return { allowed: generation <= FREE_LIMITS.maxGenerations, max: FREE_LIMITS.maxGenerations };
}

export async function isProFeature(feature: ProFeature, familyId?: string): Promise<boolean> {
  const tier = await getPlanTier(familyId);
  return tier === "free" && PRO_FEATURES.includes(feature);
}
