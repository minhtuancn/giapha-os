import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";

/**
 * GET /api/health/ready
 * Readiness probe — checks PostgreSQL connectivity (required) and Redis (best-effort).
 * Returns 503 if DB is unreachable.
 * Used by Coolify sentinel / Traefik to decide whether to route traffic.
 */
export async function GET() {
  const checks: Record<string, string> = {};
  let ready = true;

  // Database check (required)
  try {
    const db = getDb();
    const { error } = await db.from("profiles").select("id", { count: "exact", head: true }).execute();
    checks.database = error ? "error" : "ok";
    if (error) ready = false;
  } catch {
    checks.database = "error";
    ready = false;
  }

  // Redis check (best-effort)
  try {
    const { getRedis } = await import("@/lib/redis/client");
    const redis = getRedis();
    const pong = await redis.ping();
    checks.redis = pong === "PONG" ? "ok" : "error";
  } catch {
    checks.redis = "unavailable";
    // Redis is optional — don't fail readiness check
  }

  return NextResponse.json(
    {
      status: ready ? "ready" : "not_ready",
      uptime: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
      checks,
    },
    { status: ready ? 200 : 503 }
  );
}
