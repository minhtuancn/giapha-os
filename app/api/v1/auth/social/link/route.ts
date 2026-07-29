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
      { error: "Unauthorized" },
      { status: 401, headers: getCorsHeaders(request, "GET, OPTIONS") }
    );
  }

  try {
    const db = getDb();
    const { data: accounts } = await db
      .from("accounts")
      .select("provider, email, avatar_url, created_at")
      .eq("user_id", auth.userId)
      .execute();

    return NextResponse.json(
      { linked: accounts ?? [] },
      { status: 200, headers: getCorsHeaders(request, "GET, OPTIONS") }
    );
  } catch (error) {
    console.error("Social link list error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500, headers: getCorsHeaders(request, "GET, OPTIONS") }
    );
  }
}
