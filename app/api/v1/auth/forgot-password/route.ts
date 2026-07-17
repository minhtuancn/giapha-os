import { NextRequest, NextResponse } from "next/server";
import { getAuth } from "@/lib/auth";
import { getCorsHeaders } from "@/utils/api/cors";
import { rateLimitMiddleware, getClientIp } from "@/utils/api/rateLimit";
import { logger } from "@/lib/logger";

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "POST, OPTIONS") });
}

/**
 * POST /api/v1/auth/forgot-password
 * Request a password reset. In local auth mode, email sending is not configured,
 * so this always returns a generic response to prevent user enumeration.
 */
export async function POST(request: NextRequest) {
  // Rate limit: 5 requests per 15 minutes per IP
  const ip = getClientIp(request);
  const rl = rateLimitMiddleware(`forgot-password:${ip}`, { maxTokens: 5, refillRate: 0.0056, windowMs: 900_000 });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many requests", code: "RATE_LIMITED" },
      { status: 429, headers: { "Retry-After": "900", ...getCorsHeaders(request, "POST, OPTIONS") } }
    );
  }

  try {
    let body: { email?: string };
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON", code: "INVALID_JSON" },
        { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") }
      );
    }

    const { email } = body;
    if (!email || typeof email !== "string" || !email.includes("@")) {
      return NextResponse.json(
        { error: "Valid email required", code: "INVALID_EMAIL" },
        { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") }
      );
    }

    // Attempt reset (local auth stubs this, but we call for consistency)
    const auth = getAuth();
    await auth.resetPassword(email);

    // Always return success to prevent user enumeration
    return NextResponse.json(
      {
        message: "If an account with that email exists, a password reset link has been sent.",
      },
      { status: 200, headers: getCorsHeaders(request, "POST, OPTIONS") }
    );
  } catch (error) {
    logger.error("Forgot password error", { error: String(error) });
    // Still return success to prevent information leakage
    return NextResponse.json(
      {
        message: "If an account with that email exists, a password reset link has been sent.",
      },
      { status: 200, headers: getCorsHeaders(request, "POST, OPTIONS") }
    );
  }
}
