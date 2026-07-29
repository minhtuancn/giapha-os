import { NextRequest, NextResponse } from "next/server";
import { getSocialConfig } from "@/lib/auth/social";
import { getDb } from "@/lib/db";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ provider: string }> },
) {
  const { provider: providerId } = await params;
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const storedState = request.cookies.get("social_link_state")?.value;
  const userId = request.cookies.get("social_link_user_id")?.value;

  // Verify CSRF state
  if (!state || state !== storedState || !userId) {
    return NextResponse.redirect(new URL("/dashboard/settings/accounts?error=invalid_state", url));
  }

  const config = await getSocialConfig(providerId);
  if (!config) {
    return NextResponse.redirect(new URL("/dashboard/settings/accounts?error=invalid_provider", url));
  }

  let redirectUri = config.callbackUrl;
  if (redirectUri.startsWith("/")) {
    redirectUri = new URL(redirectUri, request.url).toString();
  }

  try {
    // Exchange code for access token
    const tokenRes = await fetch(config.tokenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code: code!,
        client_id: config.clientId,
        client_secret: config.clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });
    const tokenData = await tokenRes.json();
    const accessToken = tokenData.access_token;
    if (!accessToken) {
      return NextResponse.redirect(new URL("/dashboard/settings/accounts?error=auth_failed", url));
    }

    // Fetch user info from provider
    const userRes = await fetch(config.userInfoUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const providerUser = await userRes.json();
    const providerAccountId = providerId === "facebook" ? providerUser.id : providerUser.sub || providerUser.id;
    const email = providerUser.email || null;
    const avatarUrl = providerId === "facebook"
      ? providerUser.picture?.data?.url
      : providerUser.picture || null;

    const db = getDb();

    // Check if this social account is already linked to someone else
    const { data: existing } = await db
      .from("accounts")
      .select("user_id")
      .eq("provider", providerId)
      .eq("provider_account_id", providerAccountId)
      .maybeSingle();

    if (existing) {
      if (existing.user_id !== userId) {
        return NextResponse.redirect(
          new URL("/dashboard/settings/accounts?error=already_linked", url),
        );
      }
      // Already linked to this user — no-op
      return NextResponse.redirect(new URL("/dashboard/settings/accounts?success=already_linked", url));
    }

    // Link to current user
    await db
      .from("accounts")
      .upsert({
        user_id: userId,
        provider: providerId,
        provider_account_id: providerAccountId,
        email,
        avatar_url: avatarUrl,
      })
      .execute();

    // Clear cookies
    const response = NextResponse.redirect(
      new URL("/dashboard/settings/accounts?success=linked", url),
    );
    response.cookies.delete("social_link_state");
    response.cookies.delete("social_link_user_id");
    return response;
  } catch (error) {
    console.error("Social link callback error:", error);
    return NextResponse.redirect(new URL("/dashboard/settings/accounts?error=internal_error", url));
  }
}
