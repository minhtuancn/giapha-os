import { getDb } from "@/lib/db";
import { FREE_LIMITS, PRO_FEATURES, type PlanTier, type ProFeature } from "./limits";

/**
 * Resolve the plan tier for a specific family. Plans are stored per-family
 * in the subscriptions table (family_id). Falls back to the legacy global
 * family_settings.plan_tier, then to "free".
 */
export async function getPlanTier(familyId?: string): Promise<PlanTier> {
  const db = getDb(familyId);
  if (familyId) {
    const { data } = await db
      .from("subscriptions")
      .select("plan")
      .eq("family_id", familyId)
      .maybeSingle();
    if ((data as { plan?: string } | null)?.plan) {
      return (data as { plan: PlanTier }).plan;
    }
  }
  const { data } = await db
    .from("family_settings")
    .select("setting_value")
    .eq("setting_key", "plan_tier")
    .maybeSingle();
  return ((data as { setting_value?: PlanTier } | null)?.setting_value as PlanTier) || "free";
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
