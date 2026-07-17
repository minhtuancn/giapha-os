import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";

/**
 * GET /api/health
 * Lightweight health check for Docker HEALTHCHECK, load balancers, and monitoring.
 * Returns 200 if the app can reach the database, 503 otherwise.
 */
export async function GET() {
  const checks: Record<string, string> = {};
  let healthy = true;

  // Database check
  try {
    const db = getDb();
    const { error } = await db.from("profiles").select("id", { count: "exact", head: true }).execute();
    checks.database = error ? "error" : "ok";
    if (error) healthy = false;
  } catch {
    checks.database = "error";
    healthy = false;
  }

  // Redis check (best-effort)
  try {
    const { getRedis } = await import("@/lib/redis/client");
    const redis = getRedis();
    const pong = await redis.ping();
    checks.redis = pong === "PONG" ? "ok" : "error";
  } catch {
    checks.redis = "unavailable";
    // Redis is optional — don't fail health check
  }

  return NextResponse.json(
    {
      status: healthy ? "ok" : "degraded",
      version: process.env.NEXT_PUBLIC_APP_VERSION || "unknown",
      uptime: Math.floor(process.uptime()),
      checks,
    },
    { status: healthy ? 200 : 503 }
  );
}
