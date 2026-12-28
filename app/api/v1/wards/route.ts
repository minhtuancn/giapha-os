import { wardsOf } from "@/lib/places/vietnam";
import { getCorsHeaders } from "@/utils/api/cors";
import { NextRequest } from "next/server";
import { rateLimitMiddleware, getClientIp } from "@/utils/api/rateLimit";

export async function OPTIONS(request: NextRequest) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request) });
}

export async function GET(request: NextRequest) {
  const ip = getClientIp(request);
  const rateLimit = rateLimitMiddleware(`wards:${ip}`);
  if (!rateLimit.allowed) {
    return Response.json(
      { error: "Too many requests", code: "RATE_LIMITED" },
      { status: 429, headers: { "Retry-After": "60", ...getCorsHeaders(request) } },
    );
  }

  const { searchParams } = new URL(request.url);
  const rawId = searchParams.get("province_id");

  if (!rawId) {
    return Response.json(
      { error: "Missing province_id query parameter", code: "BAD_REQUEST" },
      { status: 400, headers: getCorsHeaders(request) },
    );
  }

  const provinceId = parseInt(rawId, 10);
  if (isNaN(provinceId) || provinceId < 1) {
    return Response.json(
      { error: "Invalid province_id", code: "BAD_REQUEST" },
      { status: 400, headers: getCorsHeaders(request) },
    );
  }

  return Response.json(wardsOf(provinceId), { headers: getCorsHeaders(request) });
}
