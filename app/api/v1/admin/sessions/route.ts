/**
 * GET /api/v1/admin/sessions — list all active sessions (admin only)
 * DELETE /api/v1/admin/sessions — revoke any session (body: { sessionId, userId })
 */

import { NextRequest, NextResponse } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import { logger } from "@/lib/logger";

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "GET, DELETE, OPTIONS") });
}

/**
 * GET — list all sessions across the system (admin only).
 */
export async function GET(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return NextResponse.json(
      { error: "Unauthorized", code: "UNAUTHORIZED" },
      { status: 401, headers: getCorsHeaders(request, "GET, OPTIONS") },
    );
  }

  // Only admins can list all sessions
  if (auth.profileRole !== "admin" && auth.profileRole !== "super_admin" && auth.profileRole !== "super_admin") {
    return NextResponse.json(
      { error: "Forbidden", code: "FORBIDDEN" },
      { status: 403, headers: getCorsHeaders(request, "GET, OPTIONS") },
    );
  }

  try {
    const db = getDb();
    const { data: sessions } = await db
      .from("auth_sessions")
      .select(`
        id,
        user_id,
        device_name,
        ip_address,
        last_active_at,
        created_at,
        expires_at,
        auth_users!inner ( email )
      `)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(100)
      .execute();

    return NextResponse.json(
      { sessions: sessions || [] },
      { status: 200, headers: getCorsHeaders(request, "GET, OPTIONS") },
    );
  } catch (error) {
    logger.error("Admin sessions list error", { error: String(error) });
    return NextResponse.json(
      { error: "Internal server error", code: "INTERNAL_ERROR" },
      { status: 500, headers: getCorsHeaders(request, "GET, OPTIONS") },
    );
  }
}

/**
 * DELETE — admin revokes any session.
 */
export async function DELETE(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return NextResponse.json(
      { error: "Unauthorized", code: "UNAUTHORIZED" },
      { status: 401, headers: getCorsHeaders(request, "DELETE, OPTIONS") },
    );
  }

  if (auth.profileRole !== "admin" && auth.profileRole !== "super_admin" && auth.profileRole !== "super_admin") {
    return NextResponse.json(
      { error: "Forbidden", code: "FORBIDDEN" },
      { status: 403, headers: getCorsHeaders(request, "DELETE, OPTIONS") },
    );
  }

  try {
    const body = await request.json();
    const { sessionId } = body;

    if (!sessionId) {
      return NextResponse.json(
        { error: "Missing sessionId", code: "MISSING_SESSION_ID" },
        { status: 400, headers: getCorsHeaders(request, "DELETE, OPTIONS") },
      );
    }

    const db = getDb();

    await db
      .from("auth_sessions")
      .update({ expires_at: new Date().toISOString() })
      .eq("id", sessionId)
      .execute();

    return NextResponse.json(
      { message: "Session revoked" },
      { status: 200, headers: getCorsHeaders(request, "DELETE, OPTIONS") },
    );
  } catch (error) {
    logger.error("Admin session revoke error", { error: String(error) });
    return NextResponse.json(
      { error: "Internal server error", code: "INTERNAL_ERROR" },
      { status: 500, headers: getCorsHeaders(request, "DELETE, OPTIONS") },
    );
  }
}
