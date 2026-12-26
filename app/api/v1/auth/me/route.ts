import { NextRequest, NextResponse } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { isFamilyAdmin, isFamilyEditor, tenantScope } from "@/utils/api/permissions";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import { logger } from "@/lib/logger";

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "GET, OPTIONS") });
}

/**
 * GET /api/v1/auth/me
 * Returns the current authenticated user's profile.
 *
 * Profile fields live in `profiles` table; email lives in `auth_users`.
 * full_name and avatar_url are derived from linked_person → persons, or null.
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
    const db = getDb(tenantScope(auth));

    // 1. Fetch profile (only columns that exist in Prisma Profile model)
    const { data: profile, error: profileError } = await db
      .from("profiles")
      .select("id, full_name, role, is_active, account_status, phone_number, linked_person_id, onboarding_completed, created_at, updated_at")
      .eq("id", auth.userId)
      .single();

    if (profileError || !profile) {
      return NextResponse.json(
        { error: "Profile not found", code: "PROFILE_NOT_FOUND" },
        { status: 404, headers: getCorsHeaders(request, "GET, OPTIONS") }
      );
    }

    // 2. Fetch email from auth_users
    const { data: authUser } = await db
      .from("auth_users")
      .select("email")
      .eq("id", auth.userId)
      .single();

    // 3. Derive full_name + avatar from linked_person (if any)
    let full_name: string | null = profile.full_name ?? null;
    let avatar_url: string | null = null;
    if (profile.linked_person_id) {
      const { data: person } = await db
        .from("persons")
        .select("full_name, avatar_url")
        .eq("id", profile.linked_person_id)
        .single();
      if (person) {
        full_name = person.full_name ?? full_name;
        avatar_url = person.avatar_url ?? null;
      }
    }

    // 4. Fetch family memberships
    const { data: memberships } = await db
      .from("family_members")
      .select("family_id, role, created_at")
      .eq("user_id", auth.userId)
      .execute();

    return NextResponse.json(
      {
        user: {
          id: profile.id,
          email: authUser?.email ?? null,
          full_name,
          role: profile.role || "member",
          is_active: profile.is_active,
          account_status: profile.account_status,
          avatar_url,
          linked_person_id: profile.linked_person_id ?? null,
          phone: profile.phone_number ?? null,
          created_at: profile.created_at,
          updated_at: profile.updated_at,
        },
        families: memberships || [],
        // Rights in the active family; `user.role` is the platform role.
        permissions: { canEdit: isFamilyEditor(auth), isAdmin: isFamilyAdmin(auth) },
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
