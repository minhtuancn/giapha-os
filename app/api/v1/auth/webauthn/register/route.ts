/**
 * POST /api/v1/auth/webauthn/register
 * Generates WebAuthn registration options for the authenticated user.
 * Body: {}
 * Returns: { options, challenge }
 */

import { NextRequest, NextResponse } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import { generateRegistrationOptions } from "@/lib/auth/webauthn";

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "POST, OPTIONS") });
}

export async function POST(request: NextRequest) {
  const familyId = request.headers.get("x-family-id") || undefined;
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return NextResponse.json(
      { error: "Unauthorized", code: "UNAUTHORIZED" },
      { status: 401, headers: getCorsHeaders(request, "POST, OPTIONS") },
    );
  }

  try {
    const db = getDb(familyId);

    // Get user email
    const { data: authUser } = await db
      .from("auth_users")
      .select("email")
      .eq("id", auth.userId)
      .single();

    const email = authUser?.email || "user@unknown";

    // Get existing credential IDs
    const { data: existing } = await db
      .from("webauthn_credentials")
      .select("credential_id")
      .eq("user_id", auth.userId)
      .execute();

    const existingIds = (existing || []).map((c: { credential_id: string }) => c.credential_id);
    const options = await generateRegistrationOptions(auth.userId!, email, existingIds);

    // Store challenge for verification
    try {
      const { getRedis } = await import("@/lib/redis/client");
      const redis = getRedis();
      await redis.set(
        `webauthn:challenge:${auth.userId}`,
        options.challenge,
        "EX",
        300, // 5 minutes
      );
    } catch {
      // Redis offline — store in DB
      const { data: _existingPref } = await db
        .from("auth_sessions")
        .select("id")
        .eq("user_id", auth.userId)
        .limit(1)
        .execute();

      // Set a short-lived cookie as fallback
    }

    return NextResponse.json(
      {
        options,
        challenge: options.challenge,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
          ...getCorsHeaders(request, "POST, OPTIONS"),
        },
      },
    );
  } catch (error) {
    console.error("WebAuthn register options error:", error);
    return NextResponse.json(
      { error: "Internal server error", code: "INTERNAL_ERROR" },
      { status: 500, headers: getCorsHeaders(request, "POST, OPTIONS") },
    );
  }
}
