/**
 * GET /api/v1/admin/social/accounts
 * Returns all linked social accounts for all users (admin only).
 */

import { NextRequest, NextResponse } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "GET, OPTIONS") });
}

export async function GET(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return NextResponse.json(
      { error: "Unauthorized", code: "UNAUTHORIZED" },
      { status: 401, headers: getCorsHeaders(request, "GET, OPTIONS") },
    );
  }

  if (auth.profileRole !== "admin" && auth.profileRole !== "super_admin" && auth.profileRole !== "super_admin") {
    return NextResponse.json(
      { error: "Forbidden", code: "FORBIDDEN" },
      { status: 403, headers: getCorsHeaders(request, "GET, OPTIONS") },
    );
  }

  try {
    const db = getDb();
    const { data: accounts } = await db
      .from("accounts")
      .select("provider, email, avatar_url, user_id, created_at")
      .order("created_at", { ascending: false })
      .execute();

    return NextResponse.json(
      { accounts: accounts ?? [] },
      { status: 200, headers: getCorsHeaders(request, "GET, OPTIONS") },
    );
  } catch (error) {
    console.error("Admin social accounts list error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500, headers: getCorsHeaders(request, "GET, OPTIONS") },
    );
  }
}
