import { NextResponse } from "next/server";

export const runtime = "nodejs";

/**
 * GET /api/health/live
 * Liveness probe — always returns 200 if the process is running.
 * No database or external dependency check.
 * Used by Docker HEALTHCHECK and Coolify restart policy.
 */
export async function GET() {
  return NextResponse.json({
    status: "alive",
    uptime: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  });
}
