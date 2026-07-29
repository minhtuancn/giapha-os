/**
 * POST /api/v1/auth/webauthn/register/verify
 * Verifies the browser's registration response and stores the credential.
 */

import { NextRequest, NextResponse } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import { verifyRegistrationResponse } from "@/lib/auth/webauthn";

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
    const body = await request.json();
    const { credential, deviceName } = body;

    if (!credential) {
      return NextResponse.json(
        { error: "Missing credential", code: "MISSING_CREDENTIAL" },
        { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") },
      );
    }

    // Get stored challenge
    let expectedChallenge: string | null = null;
    try {
      const { getRedis } = await import("@/lib/redis/client");
      const redis = getRedis();
      expectedChallenge = await redis.get(`webauthn:challenge:${auth.userId}`);
    } catch {
      // Fallback: try to get from session
    }

    if (!expectedChallenge) {
      return NextResponse.json(
        { error: "Challenge expired. Please try again.", code: "CHALLENGE_EXPIRED" },
        { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") },
      );
    }

    const verification = await verifyRegistrationResponse(credential, expectedChallenge);

    if (!verification.verified || !verification.registrationInfo) {
      return NextResponse.json(
        { error: "Verification failed", code: "VERIFICATION_FAILED" },
        { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") },
      );
    }

    const cred = verification.registrationInfo.credential;

    // Store credential in DB
    const credentialIdBase64 = cred.id;

    await db.from("webauthn_credentials").insert({
      user_id: auth.userId,
      credential_id: credentialIdBase64,
      public_key: Buffer.from(cred.publicKey).toString("hex"),
      counter: cred.counter,
      transports: JSON.stringify(cred.transports || []),
      device_name: deviceName || null,
      last_used_at: new Date().toISOString(),
    }).execute();

    // Clean up challenge
    try {
      const { getRedis } = await import("@/lib/redis/client");
      const redis = getRedis();
      await redis.del(`webauthn:challenge:${auth.userId}`);
    } catch {
      // Non-critical
    }

    return NextResponse.json(
      { verified: true, credential_id: credentialIdBase64 },
      { status: 200, headers: getCorsHeaders(request, "POST, OPTIONS") },
    );
  } catch (error) {
    console.error("WebAuthn register verify error:", error);
    return NextResponse.json(
      { error: "Internal server error", code: "INTERNAL_ERROR" },
      { status: 500, headers: getCorsHeaders(request, "POST, OPTIONS") },
    );
  }
}
