import { type NextRequest } from "next/server";
import { searchPlaces } from "@/lib/places/vietnam";
import { getCorsHeaders } from "@/utils/api/cors";
import { getClientIp, rateLimitMiddleware } from "@/utils/api/rateLimit";

export async function OPTIONS(request: NextRequest) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request) });
}

/** Communes and provinces for an address being typed: `?q=thôn Đông, Giao Thủy`. */
export async function GET(request: NextRequest) {
  const headers = getCorsHeaders(request);
  const limit = rateLimitMiddleware(`places:${getClientIp(request)}`, { maxTokens: 120, refillRate: 2, windowMs: 60_000 });
  if (!limit.allowed) {
    return Response.json({ error: "Too many requests", code: "RATE_LIMITED" }, { status: 429, headers: { "Retry-After": "60", ...headers } });
  }
  const q = new URL(request.url).searchParams.get("q") ?? "";
  return Response.json(searchPlaces(q), { headers: { "Cache-Control": "public, max-age=86400", ...headers } });
}
