"use server";
import { getDb } from "@/lib/db";

export interface RateLimitResult {
  allowed: boolean;
  reason?: string;
  remaining?: number;
}

/**
 * Check if an AI request is allowed and atomically increment quota.
 * Uses PostgreSQL function `check_and_increment_ai_quota` to avoid SELECT→UPDATE
 * race condition. Falls back to non-atomic path if function is not available.
 * BYOK users bypass quota entirely.
 */
export async function checkRateLimit(isByok: boolean): Promise<RateLimitResult> {
  if (isByok) return { allowed: true };

  const db = getDb();

  // Atomic check-and-increment via database function (prevents race condition)
  const { data, error } = await db.rpc("check_and_increment_ai_quota");

  if (!error && data && Array.isArray(data) && data.length > 0) {
    const row = data[0] as { allowed: boolean; remaining: number; reason: string | null };
    return {
      allowed: row.allowed,
      reason: row.reason ?? undefined,
      remaining: row.remaining >= 0 ? row.remaining : undefined,
    };
  }

  // Fallback: non-atomic path (used before RPC is deployed)
  console.warn("[rateLimiter] RPC check_and_increment_ai_quota unavailable, using fallback:", error);

  const { data: sub } = await db
    .from("subscriptions")
    .select("*")
    .is("family_id", null)
    .eq("is_active", true)
    .maybeSingle();

  if (!sub) {
    return {
      allowed: false,
      reason:
        "Chưa có gói thuê bao. Vui lòng cấu hình API key riêng (BYOK) hoặc liên hệ admin.",
    };
  }

  if (sub.ai_requests_limit === -1) return { allowed: true }; // Enterprise unlimited

  if (sub.ai_requests_used >= sub.ai_requests_limit) {
    return {
      allowed: false,
      reason: `Đã hết quota AI tháng này (${sub.ai_requests_used}/${sub.ai_requests_limit} requests). Quota sẽ reset vào đầu tháng sau.`,
    };
  }

  await db
    .from("subscriptions")
    .update({ ai_requests_used: sub.ai_requests_used + 1 })
    .eq("id", sub.id)
    .execute();

  return { allowed: true, remaining: sub.ai_requests_limit - sub.ai_requests_used - 1 };
}
