import { NextRequest, NextResponse } from "next/server";
import { getAuth } from "@/lib/auth";
import { getCorsHeaders } from "@/utils/api/cors";

/**
 * POST /api/v1/auth/refresh
 * Refresh expired access token
 */

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "POST, OPTIONS") });
}

export async function POST(request: NextRequest) {
  try {
    let body: { refresh_token?: string };
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON", code: "INVALID_JSON" },
        { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") }
      );
    }

    const { refresh_token } = body;
    if (!refresh_token) {
      return NextResponse.json(
        { error: "Refresh token required", code: "MISSING_TOKEN" },
        { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") }
      );
    }

    const auth = getAuth();
    const result = await auth.refreshToken(refresh_token);

    if (result.error || !result.accessToken) {
      return NextResponse.json(
        { error: "Token refresh failed", code: "REFRESH_FAILED" },
        { status: 401, headers: getCorsHeaders(request, "POST, OPTIONS") }
      );
    }

    return NextResponse.json(
      {
        access_token: result.accessToken,
        refresh_token: result.refreshToken,
        expires_in: 3600,
        token_type: "Bearer",
      },
      { status: 200, headers: getCorsHeaders(request, "POST, OPTIONS") }
    );
  } catch (error) {
    console.error("Refresh error:", error);
    return NextResponse.json(
      { error: "Internal error", code: "INTERNAL_ERROR" },
      { status: 500, headers: getCorsHeaders(request, "POST, OPTIONS") }
    );
  }
}
