import { NextRequest, NextResponse } from "next/server";
import { getAuth } from "@/lib/auth";
import { generateAccessToken } from "@/lib/auth/local-auth";
import { changePassword, isStrongPassword } from "@/lib/auth/password";
import { rateLimitMiddleware } from "@/utils/api/rateLimit";
import { verifyAuth } from "@/utils/api/auth";
import { getCorsHeaders } from "@/utils/api/cors";
import { logger } from "@/lib/logger";

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "POST, OPTIONS") });
}

/**
 * POST /api/v1/auth/reset-password
 * Supports forgot-token reset `{ token, password }` and `{ current_password, new_password, refresh_token }`
 * from someone signed in, whose other devices are signed out.
 */
export async function POST(request: NextRequest) {
  let body: { token?: unknown; password?: unknown; current_password?: unknown; new_password?: unknown; refresh_token?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON", code: "INVALID_JSON" },
      { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") }
    );
  }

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
    const { user } = await getAuth().getUser((request.headers.get("authorization") ?? "").replace("Bearer ", ""));
    const limit = rateLimitMiddleware(`password:${auth.userId}`, { maxTokens: 5, refillRate: 0.0056, windowMs: 900_000 });
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many attempts", code: "RATE_LIMITED" },
        { status: 429, headers: { "Retry-After": "900", ...getCorsHeaders(request, "POST, OPTIONS") } }
      );
    }
    if (!user || (await changePassword(user.id, body.current_password, newPassword, body.refresh_token)) !== "changed") {
      return NextResponse.json(
        { error: "The current password is wrong", code: "WRONG_PASSWORD" },
        { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") }
      );
    }

    return NextResponse.json(
      {
        message: "Password updated successfully",
        // The token that asked was ended with the others.
        access_token: await generateAccessToken(user, { role: auth.profileRole, is_active: true, account_status: "active" }),
      },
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
