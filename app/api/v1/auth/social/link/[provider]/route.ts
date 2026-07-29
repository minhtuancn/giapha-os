import { NextRequest, NextResponse } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { getSocialConfig } from "@/lib/auth/social";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import crypto from "crypto";

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "POST, DELETE, OPTIONS") });
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ provider: string }> },
) {
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: getCorsHeaders(request, "POST, DELETE, OPTIONS") }
    );
  }

  const { provider: providerId } = await params;
  const config = await getSocialConfig(providerId);
  if (!config || !config.enabled) {
    return NextResponse.json(
      { error: "Provider not available" },
      { status: 400, headers: getCorsHeaders(request, "POST, DELETE, OPTIONS") }
    );
  }

  // Generate CSRF state tied to current user
  const state = crypto.randomBytes(32).toString("hex");

  let redirectUri = config.callbackUrl;
  if (redirectUri.startsWith("/")) {
    redirectUri = new URL(redirectUri, request.url).toString();
  }

  const paramsUrl = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: config.scopes.join(" "),
    state,
  });

  const authUrl = `${config.authorizationUrl}?${paramsUrl.toString()}`;
  const response = NextResponse.redirect(authUrl);

  // Store state in cookie for callback verification
  response.cookies.set("social_link_state", state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 600, // 10 minutes
    path: "/",
  });
  response.cookies.set("social_link_user_id", auth.userId!, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 600,
    path: "/",
  });

  return response;
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ provider: string }> },
) {
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: getCorsHeaders(request, "POST, DELETE, OPTIONS") }
    );
  }

  const { provider: providerId } = await params;
  const db = getDb();

  try {
    // Check if user has other login methods
    const { data: accounts } = await db
      .from("accounts")
      .select("id")
      .eq("user_id", auth.userId)
      .execute();

    const { data: authUser } = await db
      .from("auth_users")
      .select("password_hash")
      .eq("id", auth.userId)
      .single();

    // If only 1 linked provider and no password, prevent unlinking
    if ((accounts?.length ?? 0) <= 1 && !authUser?.password_hash) {
      return NextResponse.json(
        { error: "Cannot remove last login method. Set a password first." },
        { status: 400, headers: getCorsHeaders(request, "POST, DELETE, OPTIONS") }
      );
    }

    await db
      .from("accounts")
      .delete()
      .eq("user_id", auth.userId)
      .eq("provider", providerId)
      .execute();

    return NextResponse.json(
      { success: true },
      { status: 200, headers: getCorsHeaders(request, "POST, DELETE, OPTIONS") }
    );
  } catch (error) {
    console.error("Social link delete error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500, headers: getCorsHeaders(request, "POST, DELETE, OPTIONS") }
    );
  }
}
