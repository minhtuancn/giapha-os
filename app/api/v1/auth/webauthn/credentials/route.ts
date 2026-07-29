/**
 * GET /api/v1/auth/webauthn/credentials
 * Lists WebAuthn credentials for the authenticated user.
 */

import { NextRequest, NextResponse } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "GET, OPTIONS") });
}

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
    const { data: credentials } = await db
      .from("webauthn_credentials")
      .select("id, device_name, created_at, last_used_at")
      .eq("user_id", auth.userId)
      .order("created_at", { ascending: false })
      .execute();

    return NextResponse.json(
      { credentials: credentials || [] },
      { status: 200, headers: getCorsHeaders(request, "GET, OPTIONS") },
    );
  } catch (error) {
    console.error("WebAuthn credentials list error:", error);
    return NextResponse.json(
      { error: "Internal server error", code: "INTERNAL_ERROR" },
      { status: 500, headers: getCorsHeaders(request, "GET, OPTIONS") },
    );
  }
}
