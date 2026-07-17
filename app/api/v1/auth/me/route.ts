import { NextRequest, NextResponse } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import { logger } from "@/lib/logger";

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "GET, OPTIONS") });
}

/**
 * GET /api/v1/auth/me
 * Returns the current authenticated user's profile.
 */
export async function GET(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return NextResponse.json(
      { error: auth.error ?? "Unauthorized", code: "UNAUTHORIZED" },
      { status: 401, headers: getCorsHeaders(request, "GET, OPTIONS") }
    );
  }

  try {
    const db = getDb();
    const { data: profile, error } = await db
      .from("profiles")
      .select("id, email, full_name, role, is_active, account_status, avatar_url, phone, created_at, updated_at")
      .eq("id", auth.userId)
      .single();

    if (error || !profile) {
      return NextResponse.json(
        { error: "Profile not found", code: "PROFILE_NOT_FOUND" },
        { status: 404, headers: getCorsHeaders(request, "GET, OPTIONS") }
      );
    }

    // Fetch family memberships
    const { data: memberships } = await db
      .from("family_members")
      .select("family_id, role, joined_at")
      .eq("user_id", auth.userId)
      .execute();

    return NextResponse.json(
      {
        user: {
          id: profile.id,
          email: profile.email,
          full_name: profile.full_name,
          role: profile.role || "member",
          is_active: profile.is_active,
          account_status: profile.account_status,
          avatar_url: profile.avatar_url,
          phone: profile.phone,
          created_at: profile.created_at,
          updated_at: profile.updated_at,
        },
        families: memberships || [],
      },
      { status: 200, headers: getCorsHeaders(request, "GET, OPTIONS") }
    );
  } catch (error) {
    logger.error("Get current user error", { error: String(error), userId: auth.userId });
    return NextResponse.json(
      { error: "Internal server error", code: "INTERNAL_ERROR" },
      { status: 500, headers: getCorsHeaders(request, "GET, OPTIONS") }
    );
  }
}
