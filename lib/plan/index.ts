import { getDb } from "@/lib/db";
import { FREE_LIMITS, PRO_FEATURES, type PlanTier, type ProFeature } from "./limits";

export async function getPlanTier(): Promise<PlanTier> {
  const db = getDb();
  const { data } = await db
    .from("family_settings")
    .select("setting_value")
    .eq("setting_key", "plan_tier")
    .maybeSingle();
  return (data?.setting_value as PlanTier) || "free";
}

export async function checkMemberLimit(): Promise<{ allowed: boolean; current: number; max: number }> {
  const tier = await getPlanTier();
  if (tier === "pro") return { allowed: true, current: 0, max: Infinity };
  const db = getDb();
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

export async function checkGenerationLimit(generation: number): Promise<{ allowed: boolean; max: number }> {
  const tier = await getPlanTier();
  if (tier === "pro") return { allowed: true, max: Infinity };
  return { allowed: generation <= FREE_LIMITS.maxGenerations, max: FREE_LIMITS.maxGenerations };
}

export async function isProFeature(feature: ProFeature): Promise<boolean> {
  const tier = await getPlanTier();
  return tier === "free" && PRO_FEATURES.includes(feature);
}
