/**
 * POST /api/v1/auth/webauthn/authenticate/verify
 * Verifies WebAuthn authentication and returns JWT tokens.
 */

import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import { generateAccessToken } from "@/lib/auth/local-auth";
import { verifyAuthenticationResponse } from "@/lib/auth/webauthn";
import bcrypt from "bcryptjs";

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "POST, OPTIONS") });
}

export async function POST(request: NextRequest) {
  const familyId = request.headers.get("x-family-id") || undefined;
  const db = getDb(familyId);

  try {
    const body = await request.json();
    const { credential, userId } = body;

    if (!credential || !userId) {
      return NextResponse.json(
        { error: "Missing credential or userId", code: "MISSING_PARAMS" },
        { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") },
      );
    }

    // Get stored challenge
    let expectedChallenge: string | null = null;
    try {
      const { getRedis } = await import("@/lib/redis/client");
      const redis = getRedis();
      const stored = await redis.get(`webauthn:auth:challenge:${userId}`);
      if (stored) {
        const parsed = JSON.parse(stored);
        expectedChallenge = parsed.challenge;
      }
    } catch {
      // Non-critical
    }

    if (!expectedChallenge) {
      return NextResponse.json(
        { error: "Challenge expired", code: "CHALLENGE_EXPIRED" },
        { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") },
      );
    }

    // Get the stored credential
    const credentialId = credential.id;
    const { data: storedCred } = await db
      .from("webauthn_credentials")
      .select("*")
      .eq("credential_id", credentialId)
      .eq("user_id", userId)
      .single();

    if (!storedCred) {
      return NextResponse.json(
        { error: "Credential not found", code: "CREDENTIAL_NOT_FOUND" },
        { status: 404, headers: getCorsHeaders(request, "POST, OPTIONS") },
      );
    }

    // Convert stored hex public key to Buffer
    const publicKeyBuffer = Buffer.from(storedCred.public_key, "hex");

    const verification = await verifyAuthenticationResponse(
      credential,
      expectedChallenge,
      new Uint8Array(publicKeyBuffer),
      storedCred.counter,
    );

    if (!verification.verified || !verification.authenticationInfo) {
      return NextResponse.json(
        { error: "Authentication verification failed", code: "VERIFICATION_FAILED" },
        { status: 401, headers: getCorsHeaders(request, "POST, OPTIONS") },
      );
    }

    // Update counter and last_used_at
    await db
      .from("webauthn_credentials")
      .update({
        counter: verification.authenticationInfo.newCounter,
        last_used_at: new Date().toISOString(),
      })
      .eq("id", storedCred.id)
      .execute();

    // Generate JWT tokens
    const { data: authUser } = await db
      .from("auth_users")
      .select("email")
      .eq("id", userId)
      .single();

    const email = authUser?.email || "user@unknown";

    // Fetch profile claims
    let profileClaims: Record<string, unknown> | undefined;
    const { data: profile } = await db
      .from("profiles")
      .select("role, is_active, account_status")
      .eq("id", userId)
      .single();

    if (profile) {
      profileClaims = {
        role: profile.role || "member",
        is_active: profile.is_active,
        account_status: profile.account_status,
      };
    }

    const accessToken = await generateAccessToken(
      { id: userId, email },
      profileClaims,
    );

    // Generate refresh token
    const refreshTokenBytes = new Uint8Array(32);
    crypto.getRandomValues(refreshTokenBytes);
    const refreshToken = Array.from(refreshTokenBytes, (b) => b.toString(16).padStart(2, "0")).join("");
    const refreshHash = await bcrypt.hash(refreshToken, 10);

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30);

    await db.from("refresh_tokens").insert({
      user_id: userId,
      token_hash: refreshHash,
      ip_address: request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown",
      user_agent: request.headers.get("user-agent") || "webauthn",
      expires_at: expiresAt.toISOString(),
    }).execute();

    // Clean up challenge
    try {
      const { getRedis } = await import("@/lib/redis/client");
      const redis = getRedis();
      await redis.del(`webauthn:auth:challenge:${userId}`);
    } catch {
      // Non-critical
    }

    return NextResponse.json(
      {
        access_token: accessToken,
        refresh_token: refreshToken,
        expires_in: 3600,
        token_type: "Bearer",
        user_id: userId,
      },
      { status: 200, headers: getCorsHeaders(request, "POST, OPTIONS") },
    );
  } catch (error) {
    console.error("WebAuthn authenticate verify error:", error);
    return NextResponse.json(
      { error: "Internal server error", code: "INTERNAL_ERROR" },
      { status: 500, headers: getCorsHeaders(request, "POST, OPTIONS") },
    );
  }
}
