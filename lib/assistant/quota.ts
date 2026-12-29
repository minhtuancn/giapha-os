import { getDb } from "@/lib/db";
import { getPlanTier } from "@/lib/plan";
import { AI_MONTHLY_QUESTIONS, type PlanTier } from "@/lib/plan/limits";

export const LIMIT_KEYS: Record<PlanTier, string> = { free: "platform_ai_limit_free", pro: "platform_ai_limit_pro" };

/** Questions a family may ask each month on each plan, as set by the administrator. */
export async function planLimits(): Promise<Record<PlanTier, number>> {
  const { data } = await getDb().from("family_settings").select("setting_key, setting_value").in("setting_key", Object.values(LIMIT_KEYS)).execute();
  const set = new Map(((data ?? []) as Array<{ setting_key: string; setting_value: string | null }>).map((row) => [row.setting_key, row.setting_value]));
  const read = (tier: PlanTier) => {
    const value = Number(set.get(LIMIT_KEYS[tier]) || NaN);
    return Number.isInteger(value) && value >= 0 ? value : AI_MONTHLY_QUESTIONS[tier];
  };
  return { free: read("free"), pro: read("pro") };
}

/** What is left this month. Questions answered with the family's own key do not count. */
export async function quotaOf(familyId: string): Promise<{ limit: number; left: number }> {
  const now = new Date();
  const [tier, limits, { count }] = await Promise.all([
    getPlanTier(familyId),
    planLimits(),
    getDb()
      .from("ai_usage_events")
      .select("id", { count: "exact", head: true })
      .eq("family_id", familyId)
      .eq("request_type", "assistant")
      .gte("created_at", new Date(now.getFullYear(), now.getMonth(), 1).toISOString())
      .execute(),
  ]);
  return { limit: limits[tier], left: Math.max(0, limits[tier] - (count ?? 0)) };
}
