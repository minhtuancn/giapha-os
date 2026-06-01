import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import * as crypto from "crypto";

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "POST, OPTIONS") });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const refreshToken = body.refresh_token;

    if (refreshToken) {
      const db = getDb();
      const tokenHash = crypto.createHash("sha256").update(refreshToken).digest("hex");
      await db.from("refresh_tokens").delete().eq("token_hash", tokenHash).execute();
    }

    return NextResponse.json({ message: "Logged out" }, { status: 200, headers: getCorsHeaders(request, "POST, OPTIONS") });
  } catch {
    return NextResponse.json({ message: "Logged out" }, { status: 200, headers: getCorsHeaders(request, "POST, OPTIONS") });
  }
}
