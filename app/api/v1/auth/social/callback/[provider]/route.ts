/**
 * GET /api/v1/auth/social/callback/[provider]
 * Handles OAuth2 callback from Google / Facebook.
 *
 * 1. Verify state param matches cookie (CSRF protection)
 * 2. Exchange authorization code for access token
 * 3. Fetch user info from provider
 * 4. Find or create the local account (lib/auth/social-account.ts)
 * 5. Generate JWT + refresh token and redirect to dashboard
 *
 * With the cookies of /api/v1/auth/social it also adds the provider to the
 * account signed in, or takes the new person into the family that invited them.
 */

import { startSession } from "@/lib/auth/refresh-tokens";
import { NextRequest, NextResponse } from "next/server";
import { getSocialConfig } from "@/lib/auth/social";
import { getCorsHeaders } from "@/utils/api/cors";
import { generateAccessToken } from "@/lib/auth/local-auth";
import { resolveRequestUser } from "@/lib/auth/request-user";
import { REFERRAL_COOKIE } from "@/lib/referral";
import { accountOf, linkIdentity, type SocialIdentity } from "@/lib/auth/social-account";
import { requestOrigin } from "@/utils/siteUrl";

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

  // Handle provider error (user denied)
  if (error) {
    return NextResponse.redirect(new URL("/login?error=social_denied", requestOrigin(request)));
  }

  if (!code) {
    return NextResponse.redirect(new URL("/login?error=missing_code", requestOrigin(request)));
  }

  const provider = await getSocialConfig(providerId);
  if (!provider || !provider.enabled) {
    return NextResponse.redirect(new URL("/login?error=provider_disabled", requestOrigin(request)));
  }

  // Verify CSRF state
  const storedState = request.cookies.get("oauth_state")?.value;
  if (!state || !storedState || state !== storedState) {
    return NextResponse.redirect(new URL("/login?error=invalid_state", requestOrigin(request)));
  }

  try {
    // 1. Exchange code for access token
    const redirectUri = new URL(provider.callbackUrl, requestOrigin(request)).toString();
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
      return NextResponse.redirect(new URL("/login?error=token_exchange_failed", requestOrigin(request)));
    }

    // 2. Fetch user info from provider
    const userInfoResponse = await fetch(provider.userInfoUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const userInfo = await userInfoResponse.json();

    const providerAccountId = provider.id === "facebook" ? userInfo.id : userInfo.sub || userInfo.id;
    const email = userInfo.email;
    const avatarUrl = provider.id === "facebook"
      ? userInfo.picture?.data?.url
      : userInfo.picture;

    if (!providerAccountId) {
      return NextResponse.redirect(new URL("/login?error=no_provider_id", requestOrigin(request)));
    }

    // 3. The account, which must be allowed in
    const identity: SocialIdentity = {
      provider: provider.id,
      accountId: String(providerAccountId),
      email: typeof email === "string" ? email : null,
      // Facebook does not say whether it has checked the address.
      emailVerified: provider.id === "google" && [true, "true"].includes(userInfo.email_verified ?? userInfo.verified_email),
      name: typeof userInfo.name === "string" ? userInfo.name : null,
      avatarUrl: avatarUrl ?? null,
    };
    if (request.cookies.get("oauth_link")?.value === state) {
      // Only the session says whose account it is, never something the browser could write itself.
      const user = await resolveRequestUser(null, request.cookies.get("access_token")?.value);
      const result = user ? await linkIdentity(user.id, identity) : null;
      const linked = NextResponse.redirect(new URL(!result ? "/login" : `/dashboard/account?${result === "linked" ? "success" : "error"}=${result}#linked`, requestOrigin(request)));
      linked.cookies.delete("oauth_link");
      return linked;
    }
    const invitation = request.cookies.get("oauth_invitation")?.value;
    const account = await accountOf(identity, invitation, request.cookies.get(REFERRAL_COOKIE)?.value);
    if ("refused" in account) {
      return NextResponse.redirect(new URL(`/login?error=${account.refused}`, requestOrigin(request)));
    }

    // 4. Generate JWT
    const jwt = await generateAccessToken(account.user, account.claims);

    // 5. Generate refresh token (simple random)
    const refreshToken = await startSession(account.user.id, {
      ip: request.headers.get("x-forwarded-for")?.split(",")[0],
      userAgent: request.headers.get("user-agent") ?? "social-login",
    });

    // 6. Redirect to dashboard with tokens in fragment (hash) to avoid server logs
    // Actually set cookies directly for the redirect
    // An invitation that did not work says why on its own page.
    const next = account.familyId ? "/dashboard/welcome" : invitation ? `/join/${invitation}` : "/dashboard";
    const response = NextResponse.redirect(new URL(next, requestOrigin(request)));
    const isSecure = process.env.NODE_ENV === "production";
    response.cookies.delete("oauth_invitation");
    // The family that pages show; the browser's own copy follows from it.
    if (account.familyId) response.cookies.set("current_family_id", account.familyId, { sameSite: "lax", secure: isSecure, maxAge: 365 * 86_400, path: "/" });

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

    return response;
  } catch (err) {
    console.error("Social login callback error:", err);
    return NextResponse.redirect(new URL("/login?error=internal_error", requestOrigin(request)));
  }
}
