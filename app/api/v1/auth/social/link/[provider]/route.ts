import { NextRequest, NextResponse } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "DELETE, OPTIONS") });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ provider: string }> },
) {
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: getCorsHeaders(request, "DELETE, OPTIONS") }
    );
  }

  const { provider: providerId } = await params;
  const db = getDb();

  try {
    // Check if user has other login methods
    const { data: accounts } = await db
      .from("accounts")
      .select("id")
      .eq("user_id", auth.userId)
      .execute();

    const { data: authUser } = await db
      .from("auth_users")
      .select("has_password")
      .eq("id", auth.userId)
      .single();

    // If only 1 linked provider and no password, prevent unlinking
    if ((accounts?.length ?? 0) <= 1 && !authUser?.has_password) {
      return NextResponse.json(
        { error: "Cannot remove last login method. Set a password first." },
        { status: 400, headers: getCorsHeaders(request, "DELETE, OPTIONS") }
      );
    }

    await db
      .from("accounts")
      .delete()
      .eq("user_id", auth.userId)
      .eq("provider", providerId)
      .execute();

    return NextResponse.json(
      { success: true },
      { status: 200, headers: getCorsHeaders(request, "DELETE, OPTIONS") }
    );
  } catch (error) {
    console.error("Social link delete error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500, headers: getCorsHeaders(request, "DELETE, OPTIONS") }
    );
  }
}
