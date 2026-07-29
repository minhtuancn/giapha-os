/**
 * GET /api/v1/auth/social/callback/[provider]
 * Handles OAuth2 callback from Google / Facebook.
 *
 * 1. Verify state param matches cookie (CSRF protection)
 * 2. Exchange authorization code for access token
 * 3. Fetch user info from provider
 * 4. Find or create local account linked to this provider account
 * 5. Generate JWT + refresh token and redirect to dashboard
 */

import { NextRequest, NextResponse } from "next/server";
import { getSocialProvider } from "@/lib/auth/social";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import { generateAccessToken } from "@/lib/auth/local-auth";
import bcrypt from "bcryptjs";

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "GET, OPTIONS") });
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ provider: string }> },
) {
  const { provider: providerId } = await params;
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const error = searchParams.get("error");

  const familyId = request.headers.get("x-family-id") || undefined;
  const db = getDb(familyId);

  // Handle provider error (user denied)
  if (error) {
    return NextResponse.redirect(new URL("/login?error=social_denied", request.url));
  }

  if (!code) {
    return NextResponse.redirect(new URL("/login?error=missing_code", request.url));
  }

  const provider = getSocialProvider(providerId);
  if (!provider || !provider.enabled) {
    return NextResponse.redirect(new URL("/login?error=provider_disabled", request.url));
  }

  // Verify CSRF state
  const storedState = request.cookies.get("oauth_state")?.value;
  if (!state || !storedState || state !== storedState) {
    return NextResponse.redirect(new URL("/login?error=invalid_state", request.url));
  }

  try {
    // 1. Exchange code for access token
    const redirectUri = new URL(provider.callbackUrl, request.url).toString();
    const tokenResponse = await fetch(provider.tokenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: provider.clientId,
        client_secret: provider.clientSecret,
        code,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }).toString(),
    });

    const tokenData = await tokenResponse.json();
    const accessToken = tokenData.access_token;

    if (!accessToken) {
      return NextResponse.redirect(new URL("/login?error=token_exchange_failed", request.url));
    }

    // 2. Fetch user info from provider
    const userInfoResponse = await fetch(provider.userInfoUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const userInfo = await userInfoResponse.json();

    const providerAccountId = provider.id === "facebook" ? userInfo.id : userInfo.sub || userInfo.id;
    const email = userInfo.email;
    const name = userInfo.name || email?.split("@")[0] || "User";
    const avatarUrl = provider.id === "facebook"
      ? userInfo.picture?.data?.url
      : userInfo.picture;

    if (!providerAccountId) {
      return NextResponse.redirect(new URL("/login?error=no_provider_id", request.url));
    }

    // 3. Find existing account link
    const { data: existingAccount } = await db
      .from("accounts")
      .select("user_id")
      .eq("provider", providerId)
      .eq("provider_account_id", providerAccountId)
      .single();

    let userId: string;

    if (existingAccount) {
      // Existing link — use that user
      userId = existingAccount.user_id;
    } else if (email) {
      // Try to find user by email
      const { data: existingUser } = await db
        .from("auth_users")
        .select("id")
        .eq("email", email.toLowerCase().trim())
        .single();

      if (existingUser) {
        // Link account to existing user
        userId = existingUser.id;
        await db.from("accounts").insert({
          user_id: userId,
          provider: providerId,
          provider_account_id: providerAccountId,
          email,
          avatar_url: avatarUrl,
        }).execute();
      } else {
        // Create new user + profile
        const randomPassword = crypto.randomUUID() + crypto.randomUUID();
        const passwordHash = await bcrypt.hash(randomPassword, 10);

        const { data: newUser } = await db
          .from("auth_users")
          .insert({
            email: (email || `${providerAccountId}@${providerId}.local`).toLowerCase().trim(),
            password_hash: passwordHash,
          })
          .select("id")
          .single();

        if (!newUser) {
          return NextResponse.redirect(new URL("/login?error=user_creation_failed", request.url));
        }

        userId = newUser.id;

        // Create profile
        await db.from("profiles").insert({
          id: userId,
          role: "member",
          is_active: true,
          account_status: "active",
        }).execute();

        // Link account
        await db.from("accounts").insert({
          user_id: userId,
          provider: providerId,
          provider_account_id: providerAccountId,
          email,
          avatar_url: avatarUrl,
        }).execute();
      }
    } else {
      // No email from provider — can't create account
      return NextResponse.redirect(new URL("/login?error=no_email", request.url));
    }

    // 4. Generate JWT
    const jwt = await generateAccessToken(
      { id: userId, email: email || "" },
      { role: "member", is_active: true, account_status: "active" },
    );

    // 5. Generate refresh token (simple random)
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
      user_agent: request.headers.get("user-agent") || "social-login",
      expires_at: expiresAt.toISOString(),
    }).execute();

    // 6. Redirect to dashboard with tokens in fragment (hash) to avoid server logs
    const redirectUrl = new URL("/login", request.url);
    // Actually set cookies directly for the redirect
    const response = NextResponse.redirect(new URL("/dashboard", request.url));
    const isSecure = process.env.NODE_ENV === "production";

    response.cookies.set("access_token", jwt, {
      httpOnly: false, // must be readable by client JS for apiClient
      secure: isSecure,
      sameSite: "lax",
      maxAge: 7 * 24 * 3600,
      path: "/",
    });
    response.cookies.set("refresh_token", refreshToken, {
      httpOnly: false,
      secure: isSecure,
      sameSite: "lax",
      maxAge: 7 * 24 * 3600,
      path: "/",
    });

    // Also set a flag so client JS knows to save to localStorage
    response.cookies.set("social_login", "true", {
      httpOnly: false,
      secure: isSecure,
      sameSite: "lax",
      maxAge: 60,
      path: "/",
    });

    return response;
  } catch (err) {
    console.error("Social login callback error:", err);
    return NextResponse.redirect(new URL("/login?error=internal_error", request.url));
  }
}
