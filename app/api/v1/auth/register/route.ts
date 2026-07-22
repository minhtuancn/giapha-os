import { NextRequest, NextResponse } from "next/server";
import { getAuth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import { rateLimitMiddleware, getClientIp } from "@/utils/api/rateLimit";
import { logger } from "@/lib/logger";

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "POST, OPTIONS") });
}

export async function POST(request: NextRequest) {
  const familyId = request.headers ? request.headers.get("x-family-id") || undefined : undefined;
  // Rate limit: 5 registrations per 15 minutes per IP
  const ip = getClientIp(request);
  const rl = rateLimitMiddleware(`register:${ip}`, { maxTokens: 5, refillRate: 0.0056, windowMs: 900_000 });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many registration attempts", code: "RATE_LIMITED" },
      { status: 429, headers: { "Retry-After": "900", ...getCorsHeaders(request, "POST, OPTIONS") } }
    );
  }

  try {
    const { email, password } = await request.json();
    if (!email || !password || password.length < 8) {
      return NextResponse.json({ error: "Email and password (min 8 chars) required", code: "VALIDATION_ERROR" }, { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") });
    }

    const db = getDb(familyId);
    // Check if first user → auto admin (before signUp to avoid race condition)
    const { count } = await db.from("profiles").select("id", { count: "exact", head: true }).execute();
    const isFirstUser = (count ?? 0) === 0;

    const auth = getAuth();
    const result = await auth.signUp(email, password);
    if (result.error || !result.user) {
      return NextResponse.json({ error: result.error || "Registration failed", code: "REGISTER_FAILED" }, { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") });
    }

    const role = isFirstUser ? "admin" : "member";
    const accountStatus = role === "admin" ? "active" : "pending";

    await db.from("profiles").upsert({
      id: result.user.id,
      role,
      is_active: role === "admin",
      account_status: accountStatus,
    }).execute();

    if (role === "admin" && result.accessToken) {
      return NextResponse.json({
        access_token: result.accessToken,
        refresh_token: result.refreshToken,
        user_id: result.user.id,
        user_role: role,
        message: "Admin account created",
      }, { status: 201, headers: getCorsHeaders(request, "POST, OPTIONS") });
    }

    return NextResponse.json({
      message: "Registration successful. Waiting for admin approval.",
      user_id: result.user.id,
      account_status: accountStatus,
    }, { status: 201, headers: getCorsHeaders(request, "POST, OPTIONS") });
  } catch (err) {
    logger.error("Register error", { error: String(err) });
    return NextResponse.json({ error: "Internal server error", code: "INTERNAL_ERROR" }, { status: 500, headers: getCorsHeaders(request, "POST, OPTIONS") });
  }
}
