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
 * Supports forgot-token reset `{ token, password }` and authenticated `{ new_password }`.
 */
export async function POST(request: NextRequest) {
  let body: { token?: unknown; password?: unknown; new_password?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON", code: "INVALID_JSON" },
      { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") }
    );
  }

  const isStrongPassword = (value: unknown): value is string =>
    typeof value === "string" && value.length >= 8 && /[A-Z]/.test(value) && /[0-9]/.test(value) && /[^A-Za-z0-9]/.test(value);

  if (typeof body.token === "string" || typeof body.password === "string") {
    if (typeof body.token !== "string" || !body.token.trim() || !isStrongPassword(body.password)) {
      return NextResponse.json(
        { error: "Invalid reset token or password", code: "INVALID_INPUT" },
        { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") }
      );
    }

    try {
      const result = await getAuth().resetPasswordWithToken(body.token, body.password);
      if (result.error) {
        return NextResponse.json(
          { error: result.error, code: "TOKEN_INVALID" },
          { status: 401, headers: getCorsHeaders(request, "POST, OPTIONS") }
        );
      }
      return NextResponse.json(
        { message: "Password reset successfully" },
        { status: 200, headers: getCorsHeaders(request, "POST, OPTIONS") }
      );
    } catch (error) {
      logger.error("Token password reset error", { error: String(error) });
      return NextResponse.json(
        { error: "Internal server error", code: "INTERNAL_ERROR" },
        { status: 500, headers: getCorsHeaders(request, "POST, OPTIONS") }
      );
    }
  }

  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return NextResponse.json(
      { error: auth.error ?? "Unauthorized", code: "UNAUTHORIZED" },
      { status: 401, headers: getCorsHeaders(request, "POST, OPTIONS") }
    );
  }

  const newPassword = body.new_password;
  if (!isStrongPassword(newPassword)) {
    return NextResponse.json(
      { error: "Password must be at least 8 characters with uppercase, digit, and special character", code: "INVALID_PASSWORD" },
      { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") }
    );
  }

  try {
    const authHeader = request.headers.get("authorization");
    const token = authHeader?.startsWith("Bearer ") ? authHeader.substring(7) : null;
    if (!token) {
      return NextResponse.json(
        { error: "Token required", code: "MISSING_TOKEN" },
        { status: 401, headers: getCorsHeaders(request, "POST, OPTIONS") }
      );
    }

    const result = await getAuth().updatePassword(token, newPassword);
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
