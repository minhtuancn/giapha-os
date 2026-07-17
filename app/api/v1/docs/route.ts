import { NextRequest, NextResponse } from "next/server";
import { getApiDocs } from "@/lib/swagger";
import { getCorsHeaders } from "@/utils/api/cors";
import { rateLimitMiddleware, getClientIp } from "@/utils/api/rateLimit";

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "GET, OPTIONS") });
}

export async function GET(request: NextRequest) {
  const ip = getClientIp(request);
  const rateLimit = rateLimitMiddleware(`docs:${ip}`);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many requests", code: "RATE_LIMITED" },
      { status: 429, headers: { "Retry-After": "60", ...getCorsHeaders(request, "GET, OPTIONS") } },
    );
  }

  const spec = await getApiDocs();
  return NextResponse.json(spec, { headers: getCorsHeaders(request, "GET, OPTIONS") });
}
