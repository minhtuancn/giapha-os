import { NextRequest, NextResponse } from "next/server";
import { getAuth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import { acceptInvitation, EmailToConfirm } from "@/lib/invitations/accept";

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
    }

    return { allowed: true };
  }
}

/** Only failures count: a household shares one address and signs in often. */
async function recordFailedLogin(ip: string, windowMs: number = 5 * 60 * 1000): Promise<void> {
  const { error } = await getDb()
    .from("login_attempts")
    .insert({ ip_address: ip, attempted_at: new Date().toISOString() })
    .execute();
  if (!error) return;

  const now = Date.now();
  const record = fallbackStore.get(ip);
  if (record && record.resetAt > now) record.count++;
  else fallbackStore.set(ip, { count: 1, resetAt: now + windowMs });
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
    let body: { email?: string; password?: string; invitation_token?: string };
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
      await recordFailedLogin(ip);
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
      .select("id, role, is_active, account_status, linked_person_id")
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

    // Someone who registered first and was invited later need not wait.
    let familyId: string | undefined;
    let emailConfirmation: "SENT" | "NOT_SENT" | undefined;
    if (profile.account_status === "pending" && typeof body.invitation_token === "string" && body.invitation_token) {
      try {
        familyId = (await acceptInvitation(body.invitation_token, { id: userId, email: authResult.user.email })).family_id;
        profile.account_status = "active";
        profile.is_active = true;
      } catch (error) {
        if (error instanceof EmailToConfirm) emailConfirmation = error.sent ? "SENT" : "NOT_SENT";
        console.warn("Invitation not accepted at login:", error);
      }
    }

    // Check account status. A new account is both inactive and pending; the
    // second tells the person what to do.
    if (!profile.is_active && profile.account_status !== "pending") {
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
          code: profile.account_status !== "pending" ? "ACCOUNT_INACTIVE" : emailConfirmation ? `ACCOUNT_PENDING_EMAIL_${emailConfirmation}` : "ACCOUNT_PENDING",
        },
        { status: 403, headers: getCorsHeaders(request, "POST, OPTIONS") }
      );
    }

    const userRole = profile.role || "member";

    // Use tokens from auth provider (signIn already stored a refresh token)
    // Re-sign access token with profile claims so middleware can read role from JWT
    // (Edge runtime in middleware cannot use Prisma — see middleware.ts getProfileFromDb)
    const { generateAccessToken } = await import("@/lib/auth/local-auth");
    const accessToken = await generateAccessToken(
      { id: userId, email: authResult.user.email ?? "" },
      { role: userRole, is_active: profile.is_active, account_status: profile.account_status },
    );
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

    // Derive full_name from linked_person (if any)
    let full_name: string | null = null;
    if (profile.linked_person_id) {
      const { data: person } = await db
        .from("persons")
        .select("full_name")
        .eq("id", profile.linked_person_id)
        .single();
      full_name = person?.full_name ?? null;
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
        user_email: authResult.user?.email ?? null,
        user_name: full_name,
        family_id: familyId,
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
