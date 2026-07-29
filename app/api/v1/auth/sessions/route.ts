/**
 * GET /api/v1/auth/sessions — list active sessions for current user
 * DELETE /api/v1/auth/sessions — revoke a session (body: { sessionId })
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
 * GET — list all active sessions for the current user.
 */
export async function GET(request: NextRequest) {
  const familyId = request.headers.get("x-family-id") || undefined;
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return NextResponse.json(
      { error: "Unauthorized", code: "UNAUTHORIZED" },
      { status: 401, headers: getCorsHeaders(request, "GET, OPTIONS") },
    );
  }

  try {
    const db = getDb(familyId);
    const { data: sessions } = await db
      .from("auth_sessions")
      .select("id, device_name, ip_address, last_active_at, created_at, expires_at")
      .eq("user_id", auth.userId)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .execute();

    return NextResponse.json(
      { sessions: sessions || [] },
      { status: 200, headers: getCorsHeaders(request, "GET, OPTIONS") },
    );
  } catch (error) {
    logger.error("Sessions list error", { error: String(error), userId: auth.userId });
    return NextResponse.json(
      { error: "Internal server error", code: "INTERNAL_ERROR" },
      { status: 500, headers: getCorsHeaders(request, "GET, OPTIONS") },
    );
  }
}

/**
 * DELETE — revoke a specific session.
 */
export async function DELETE(request: NextRequest) {
  const familyId = request.headers.get("x-family-id") || undefined;
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return NextResponse.json(
      { error: "Unauthorized", code: "UNAUTHORIZED" },
      { status: 401, headers: getCorsHeaders(request, "DELETE, OPTIONS") },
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

    const db = getDb(familyId);

    // Verify the session belongs to this user
    const { data: session } = await db
      .from("auth_sessions")
      .select("id")
      .eq("id", sessionId)
      .eq("user_id", auth.userId)
      .single();

    if (!session) {
      return NextResponse.json(
        { error: "Session not found", code: "SESSION_NOT_FOUND" },
        { status: 404, headers: getCorsHeaders(request, "DELETE, OPTIONS") },
      );
    }

    // Delete the session (or set expires_at to now)
    await db
      .from("auth_sessions")
      .update({ expires_at: new Date().toISOString() }) // effectively revoke
      .eq("id", sessionId)
      .execute();

    // Also revoke associated refresh tokens
    // (we can't easily link session to specific refresh tokens, so we rely on session expiry)

    return NextResponse.json(
      { message: "Session revoked" },
      { status: 200, headers: getCorsHeaders(request, "DELETE, OPTIONS") },
    );
  } catch (error) {
    logger.error("Session revoke error", { error: String(error), userId: auth.userId });
    return NextResponse.json(
      { error: "Internal server error", code: "INTERNAL_ERROR" },
      { status: 500, headers: getCorsHeaders(request, "DELETE, OPTIONS") },
    );
  }
}
