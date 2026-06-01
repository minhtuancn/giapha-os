import { NextRequest, NextResponse } from "next/server";
import { getAuth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import * as crypto from "crypto";

/**
 * @swagger
 * /api/v1/auth/login:
 *   post:
 *     tags: [Auth]
 *     summary: Đăng nhập
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *               password:
 *                 type: string
 *                 format: password
 *     responses:
 *       200:
 *         description: Login successful
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 access_token:
 *                   type: string
 *                 refresh_token:
 *                   type: string
 *                 expires_in:
 *                   type: integer
 *                 token_type:
 *                   type: string
 *                 user_id:
 *                   type: string
 *                 user_role:
 *                   type: string
 *       400:
 *         description: Invalid input
 *       401:
 *         description: Invalid credentials
 *       429:
 *         description: Rate limited
 */

/**
 * Database-backed rate limiting for login attempts.
 * Persists across serverless cold starts (unlike in-memory Map).
 * Falls back to in-memory if DB table is unavailable.
 */
// NOTE: In-memory fallback is per-process and resets on cold start in serverless.
// DB-backed rate limiting via login_attempts table is the primary mechanism.
// If login_attempts table doesn't exist, rate limiting is best-effort only.
const fallbackStore = new Map<string, { count: number; resetAt: number }>();

async function checkRateLimit(
  ip: string,
  maxAttempts: number = 30,
  windowMs: number = 5 * 60 * 1000,
): Promise<{ allowed: boolean; retryAfter?: number }> {
  try {
    const db = getDb();
    const windowStart = new Date(Date.now() - windowMs).toISOString();

    // Count recent failed login attempts from this IP
    const { count, error } = await db
      .from("login_attempts")
      .select("*", { count: "exact", head: true })
      .eq("ip_address", ip)
      .gte("attempted_at", windowStart)
      .execute();

    if (error) throw new Error(error);

    if ((count ?? 0) >= maxAttempts) {
      return {
        allowed: false,
        retryAfter: Math.ceil(windowMs / 1000),
      };
    }

    // Log this attempt
    await db.from("login_attempts").insert({
      ip_address: ip,
      attempted_at: new Date().toISOString(),
    }).execute();

    return { allowed: true };
  } catch {
    // Fallback to in-memory if login_attempts table doesn't exist yet
    const now = Date.now();
    const record = fallbackStore.get(ip);

    if (record && record.resetAt > now) {
      if (record.count >= maxAttempts) {
        return {
          allowed: false,
          retryAfter: Math.ceil((record.resetAt - now) / 1000),
        };
      }
      record.count++;
    } else {
      fallbackStore.set(ip, { count: 1, resetAt: now + windowMs });
    }

    return { allowed: true };
  }
}

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "POST, OPTIONS") });
}

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || 
               request.headers.get("x-real-ip") || 
               "unknown";

    // Check rate limiting
    const rateLimit = await checkRateLimit(ip);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          error: "Too many login attempts. Please try again later.",
          code: "RATE_LIMITED",
          retryAfter: rateLimit.retryAfter,
        },
        {
          status: 429,
          headers: {
            "Retry-After": rateLimit.retryAfter?.toString() || "300",
            ...getCorsHeaders(request, "POST, OPTIONS"),
          },
        }
      );
    }

    // Parse request body
    let body: { email?: string; password?: string };
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        {
          error: "Invalid JSON in request body",
          code: "INVALID_JSON",
        },
        { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") }
      );
    }

    const { email, password } = body;

    // Validate input
    if (!email || typeof email !== "string" || !email.includes("@")) {
      return NextResponse.json(
        {
          error: "Invalid email format",
          code: "INVALID_EMAIL",
        },
        { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") }
      );
    }

    if (!password || typeof password !== "string" || password.length < 8) {
      return NextResponse.json(
        {
          error: "Invalid password (minimum 8 characters)",
          code: "INVALID_PASSWORD",
        },
        { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") }
      );
    }

    // Get auth provider and database adapter
    const auth = getAuth();
    const db = getDb();

    // Authenticate user via AuthProvider
    const authResult = await auth.signIn(email, password);

    if (authResult.error || !authResult.user) {
      return NextResponse.json(
        {
          error: "Invalid email or password",
          code: "AUTH_FAILED",
        },
        { status: 401, headers: getCorsHeaders(request, "POST, OPTIONS") }
      );
    }

    const userId = authResult.user.id;

    // Fetch user profile with role
    const { data: profile, error: profileError } = await db
      .from("profiles")
      .select("id, role, is_active, account_status")
      .eq("id", userId)
      .single();

    if (profileError || !profile) {
      return NextResponse.json(
        {
          error: "User profile not found",
          code: "PROFILE_NOT_FOUND",
        },
        { status: 404, headers: getCorsHeaders(request, "POST, OPTIONS") }
      );
    }

    // Check account status
    if (!profile.is_active) {
      return NextResponse.json(
        {
          error: "Account is deactivated",
          code: "ACCOUNT_DISABLED",
        },
        { status: 403, headers: getCorsHeaders(request, "POST, OPTIONS") }
      );
    }

    if (profile.account_status && profile.account_status !== "active") {
      return NextResponse.json(
        {
          error: `Account status: ${profile.account_status}`,
          code: "ACCOUNT_INACTIVE",
        },
        { status: 403, headers: getCorsHeaders(request, "POST, OPTIONS") }
      );
    }

    const userRole = profile.role || "member";

    // Use tokens from auth provider
    const accessToken = authResult.accessToken;
    const refreshToken = authResult.refreshToken;

    if (!accessToken || !refreshToken) {
      return NextResponse.json(
        {
          error: "Failed to generate authentication tokens",
          code: "TOKEN_GENERATION_FAILED",
        },
        { status: 500, headers: getCorsHeaders(request, "POST, OPTIONS") }
      );
    }

    // Store refresh token in refresh_tokens table for rotation tracking
    const { error: tokenError } = await db.from("refresh_tokens").insert([
      {
        user_id: userId,
        token_hash: crypto.createHash("sha256").update(refreshToken).digest("hex"),
        ip_address: ip,
        user_agent: request.headers.get("user-agent") || "unknown",
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
      },
    ]).execute();

    if (tokenError) {
      console.error("Failed to store refresh token:", tokenError);
    }

    // Return token response
    return NextResponse.json(
      {
        access_token: accessToken,
        refresh_token: refreshToken,
        expires_in: 3600,
        token_type: "Bearer",
        user_id: userId,
        user_role: userRole,
        user_email: profile.email,
        user_name: profile.full_name,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
          Pragma: "no-cache",
          Expires: "0",
          ...getCorsHeaders(request, "POST, OPTIONS"),
        },
      }
    );
  } catch (error) {
    console.error("Login endpoint error:", error);
      return NextResponse.json(
        {
          error: "Internal server error",
          code: "INTERNAL_ERROR",
        },
        { status: 500, headers: getCorsHeaders(request, "POST, OPTIONS") }
      );
  }
}
