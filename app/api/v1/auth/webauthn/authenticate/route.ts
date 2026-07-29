/**
 * POST /api/v1/auth/webauthn/authenticate
 * Generates authentication options for WebAuthn login.
 * Body: { email?: string }
 * Returns: { options, challenge, userId }
 */

import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import { generateAuthenticationOptions } from "@/lib/auth/webauthn";

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "POST, OPTIONS") });
}

export async function POST(request: NextRequest) {
  const familyId = request.headers.get("x-family-id") || undefined;
  const db = getDb(familyId);

  try {
    const body = await request.json().catch(() => ({}));
    const { email } = body;

    if (!email) {
      return NextResponse.json(
        { error: "Email is required", code: "MISSING_EMAIL" },
        { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") },
      );
    }

    // Find user
    const { data: authUser } = await db
      .from("auth_users")
      .select("id")
      .eq("email", email.toLowerCase().trim())
      .single();

    if (!authUser) {
      return NextResponse.json(
        { error: "User not found", code: "USER_NOT_FOUND" },
        { status: 404, headers: getCorsHeaders(request, "POST, OPTIONS") },
      );
    }

    // Get credentials
    const { data: credentials } = await db
      .from("webauthn_credentials")
      .select("credential_id")
      .eq("user_id", authUser.id)
      .execute();

    const credentialIds = (credentials || []).map((c: { credential_id: string }) => c.credential_id);

    if (credentialIds.length === 0) {
      return NextResponse.json(
        { error: "No passkeys registered", code: "NO_PASSKEYS" },
        { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") },
      );
    }

    const options = await generateAuthenticationOptions(credentialIds);

    // Store challenge
    try {
      const { getRedis } = await import("@/lib/redis/client");
      const redis = getRedis();
      await redis.set(
        `webauthn:auth:challenge:${authUser.id}`,
        JSON.stringify({ challenge: options.challenge, userId: authUser.id }),
        "EX",
        300,
      );
    } catch {
      // Non-critical
    }

    return NextResponse.json(
      { options, challenge: options.challenge, userId: authUser.id },
      { status: 200, headers: getCorsHeaders(request, "POST, OPTIONS") },
    );
  } catch (error) {
    console.error("WebAuthn authenticate options error:", error);
    return NextResponse.json(
      { error: "Internal server error", code: "INTERNAL_ERROR" },
      { status: 500, headers: getCorsHeaders(request, "POST, OPTIONS") },
    );
  }
}
