import { NextRequest, NextResponse } from "next/server";
import { getAuth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import bcrypt from "bcryptjs";

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "POST, OPTIONS") });
}

export async function POST(request: NextRequest) {
  const familyId = request.headers ? request.headers.get("x-family-id") || undefined : undefined;
  try {
    const body = await request.json().catch(() => ({}));
    const refreshToken = body.refresh_token;

    const authHeader = request.headers.get("authorization");
    const accessToken = authHeader?.replace(/^Bearer\s+/i, "");

    if (accessToken) {
      await getAuth().signOut(accessToken);
    }

    if (typeof refreshToken === "string" && refreshToken.length > 0 && refreshToken.length <= 512) {
      const db = getDb(familyId);
      const { data: tokens } = await db
        .from("refresh_tokens")
        .select("id, token_hash")
        .is("revoked_at", null)
        .execute();

      for (const token of tokens ?? []) {
        if (await bcrypt.compare(refreshToken, token.token_hash)) {
          await db
            .from("refresh_tokens")
            .update({ revoked_at: new Date().toISOString() })
            .eq("id", token.id)
            .execute();
          break;
        }
      }
    }

    return NextResponse.json({ message: "Logged out" }, { status: 200, headers: getCorsHeaders(request, "POST, OPTIONS") });
  } catch {
    return NextResponse.json({ message: "Logged out" }, { status: 200, headers: getCorsHeaders(request, "POST, OPTIONS") });
  }
}
