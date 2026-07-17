import { NextRequest, NextResponse } from "next/server";
import { getAuth } from "@/lib/auth";
import { verifyAuth } from "@/utils/api/auth";
import { getCorsHeaders } from "@/utils/api/cors";
import { logger } from "@/lib/logger";

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "POST, OPTIONS") });
}

/**
 * POST /api/v1/auth/reset-password
 * Reset password using current JWT token (authenticated user).
 * Body: { new_password: string }
 */
export async function POST(request: NextRequest) {
  // Must be authenticated
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return NextResponse.json(
      { error: auth.error ?? "Unauthorized", code: "UNAUTHORIZED" },
      { status: 401, headers: getCorsHeaders(request, "POST, OPTIONS") }
    );
  }

  try {
    let body: { new_password?: string };
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON", code: "INVALID_JSON" },
        { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") }
      );
    }

    const { new_password } = body;
    if (!new_password || typeof new_password !== "string" || new_password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters", code: "INVALID_PASSWORD" },
        { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") }
      );
    }

    // Extract JWT token from Authorization header
    const authHeader = request.headers.get("authorization");
    const token = authHeader?.startsWith("Bearer ") ? authHeader.substring(7) : null;

    if (!token) {
      return NextResponse.json(
        { error: "Token required", code: "MISSING_TOKEN" },
        { status: 401, headers: getCorsHeaders(request, "POST, OPTIONS") }
      );
    }

    const provider = getAuth();
    const result = await provider.updatePassword(token, new_password);

    if (result.error) {
      return NextResponse.json(
        { error: result.error, code: "UPDATE_FAILED" },
        { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") }
      );
    }

    return NextResponse.json(
      { message: "Password updated successfully" },
      { status: 200, headers: getCorsHeaders(request, "POST, OPTIONS") }
    );
  } catch (error) {
    logger.error("Reset password error", { error: String(error), userId: auth.userId });
    return NextResponse.json(
      { error: "Internal server error", code: "INTERNAL_ERROR" },
      { status: 500, headers: getCorsHeaders(request, "POST, OPTIONS") }
    );
  }
}
