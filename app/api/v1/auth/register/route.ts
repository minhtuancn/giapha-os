import { NextRequest, NextResponse } from "next/server";
import { getAuth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import { rateLimitMiddleware, getClientIp } from "@/utils/api/rateLimit";
import { acceptInvitation, EmailToConfirm, isUsableInvitation } from "@/lib/invitations/accept";
import { registrationOpen } from "@/lib/settings/registration";
import { logger } from "@/lib/logger";
import { REFERRAL_COOKIE, referrerOf } from "@/lib/referral";

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "POST, OPTIONS") });
}

export async function POST(request: NextRequest) {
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
    const { email, password, full_name, phone, invitation_token } = await request.json();
    if (!email || !password || password.length < 8) {
      return NextResponse.json({ error: "Email and password (min 8 chars) required", code: "VALIDATION_ERROR" }, { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") });
    }

    const db = getDb();
    // Check if first user → auto admin (before signUp to avoid race condition)
    const { count } = await db.from("profiles").select("id", { count: "exact", head: true }).execute();
    const isFirstUser = (count ?? 0) === 0;

    // Someone invited by a family may come in while the door is closed to strangers.
    if (!isFirstUser && !(await registrationOpen()) && !(await isUsableInvitation(invitation_token, email))) {
      return NextResponse.json({ error: "Registration is closed", code: "REGISTRATION_CLOSED" }, { status: 403, headers: getCorsHeaders(request, "POST, OPTIONS") });
    }

    const auth = getAuth();
    const result = await auth.signUp(email, password);
    if (result.error || !result.user) {
      return NextResponse.json({ error: result.error || "Registration failed", code: result.error === "Email already registered" ? "EMAIL_TAKEN" : "REGISTER_FAILED" }, { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") });
    }

    // Whoever installs the system runs it: only super_admin can open /admin,
    // and only a super_admin can appoint another.
    const role = isFirstUser ? "super_admin" : "member";
    let accountStatus = isFirstUser ? "active" : "pending";
    const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim().slice(0, 200) : null);

    const { error: profileError } = await db.from("profiles").upsert({
      id: result.user.id,
      role,
      is_active: isFirstUser,
      account_status: accountStatus,
      full_name: text(full_name),
      phone_number: text(phone),
      referred_by: await referrerOf(request.cookies.get(REFERRAL_COOKIE)?.value),
    }).execute();
    if (profileError) throw new Error(profileError);

    let familyId: string | undefined;
    let emailConfirmation: "sent" | "not_sent" | undefined;
    if (typeof invitation_token === "string" && invitation_token) {
      try {
        familyId = (await acceptInvitation(invitation_token, { id: result.user.id, email })).family_id;
        accountStatus = "active";
      } catch (err) {
        if (err instanceof EmailToConfirm) emailConfirmation = err.sent ? "sent" : "not_sent";
        // The account stays, waiting for approval like any other.
        logger.warn("Invitation not accepted at registration", { error: String(err) });
      }
    }

    if (accountStatus === "active" && result.refreshToken) {
      // The token from signUp was made before the profile, so it has no role.
      const { generateAccessToken } = await import("@/lib/auth/local-auth");
      return NextResponse.json({
        access_token: await generateAccessToken(
          { id: result.user.id, email: result.user.email ?? email },
          { role, is_active: true, account_status: accountStatus },
        ),
        refresh_token: result.refreshToken,
        user_id: result.user.id,
        user_role: role,
        family_id: familyId,
        message: isFirstUser ? "Admin account created" : "Invitation accepted",
      }, { status: 201, headers: getCorsHeaders(request, "POST, OPTIONS") });
    }

    return NextResponse.json({
      message: "Registration successful. Waiting for admin approval.",
      user_id: result.user.id,
      account_status: accountStatus,
      ...(emailConfirmation ? { email_confirmation: emailConfirmation } : {}),
    }, { status: 201, headers: getCorsHeaders(request, "POST, OPTIONS") });
  } catch (err) {
    logger.error("Register error", { error: String(err) });
    return NextResponse.json({ error: "Internal server error", code: "INTERNAL_ERROR" }, { status: 500, headers: getCorsHeaders(request, "POST, OPTIONS") });
  }
}
