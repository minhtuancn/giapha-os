import { NextRequest, NextResponse } from "next/server";
import { getAuth } from "@/lib/auth";
import { endSession, hashRefreshToken } from "@/lib/auth/refresh-tokens";
import { getCorsHeaders } from "@/utils/api/cors";

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "POST, OPTIONS") });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const refreshToken = body.refresh_token;

    const authHeader = request.headers.get("authorization");
    const accessToken = authHeader?.replace(/^Bearer\s+/i, "");

    if (accessToken) {
      await getAuth().signOut(accessToken);
    }

    if (typeof refreshToken === "string" && refreshToken.length > 0 && refreshToken.length <= 512) {
      await endSession(hashRefreshToken(refreshToken));
    }

    return NextResponse.json({ message: "Logged out" }, { status: 200, headers: getCorsHeaders(request, "POST, OPTIONS") });
  } catch {
    return NextResponse.json({ message: "Logged out" }, { status: 200, headers: getCorsHeaders(request, "POST, OPTIONS") });
  }
}
