/**
 * GET /api/v1/auth/social?provider=google|facebook&invitation=…&link=1
 * Redirects the user to the OAuth provider's authorization page. An invitation
 * is kept until the person comes back; `link` adds the provider to the account
 * already signed in.
 */

import { NextRequest, NextResponse } from "next/server";
import { getSocialConfig } from "@/lib/auth/social";
import { getCorsHeaders } from "@/utils/api/cors";
import { requestOrigin } from "@/utils/siteUrl";

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "GET, OPTIONS") });
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const providerId = searchParams.get("provider");

  if (!providerId) {
    return NextResponse.json(
      { error: "Missing provider parameter", code: "MISSING_PROVIDER" },
      { status: 400, headers: getCorsHeaders(request, "GET, OPTIONS") },
    );
  }

  const provider = await getSocialConfig(providerId);

  if (!provider) {
    return NextResponse.json(
      { error: `Unsupported provider: ${providerId}`, code: "UNSUPPORTED_PROVIDER" },
      { status: 400, headers: getCorsHeaders(request, "GET, OPTIONS") },
    );
  }

  if (!provider.enabled) {
    return NextResponse.json(
      { error: `${provider.name} login is not configured`, code: "PROVIDER_DISABLED" },
      { status: 503, headers: getCorsHeaders(request, "GET, OPTIONS") },
    );
  }

  // Build OAuth2 authorization URL
  const redirectUri = new URL(provider.callbackUrl, requestOrigin(request)).toString();
  const state = crypto.randomUUID(); // CSRF token — verify on callback

  const params = new URLSearchParams({
    client_id: provider.clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: provider.scopes.join(" "),
    state,
    access_type: "offline",
    prompt: "consent",
  });

  const authUrl = `${provider.authorizationUrl}?${params.toString()}`;

  // Store state in a short-lived cookie for verification
  const response = NextResponse.redirect(authUrl);
  const cookie = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: 600, path: "/" } as const;
  response.cookies.set("oauth_state", state, cookie);
  // Left over from an attempt given up, they would change what this one does.
  const invitation = searchParams.get("invitation") ?? "";
  if (/^[\w-]{16,128}$/.test(invitation)) response.cookies.set("oauth_invitation", invitation, cookie);
  else response.cookies.delete("oauth_invitation");
  if (searchParams.get("link") === "1") response.cookies.set("oauth_link", state, cookie);
  else response.cookies.delete("oauth_link");

  return response;
}
