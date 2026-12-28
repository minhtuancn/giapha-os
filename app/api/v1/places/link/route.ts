import { type NextRequest } from "next/server";
import { followMapLink } from "@/lib/places/map-link";
import { verifyAuth } from "@/utils/api/auth";
import { getCorsHeaders } from "@/utils/api/cors";
import { rateLimitMiddleware } from "@/utils/api/rateLimit";

export async function OPTIONS(request: NextRequest) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request) });
}

/** Coordinates behind a link shared from Google Maps or Apple Maps: `?url=`. */
export async function GET(request: NextRequest) {
  const headers = getCorsHeaders(request);
  const fail = (error: string, code: string, status: number) => Response.json({ error, code }, { status, headers });
  const auth = await verifyAuth(request);
  if (!auth.valid || !auth.userId) return fail("Unauthorized", "UNAUTHORIZED", 401);
  if (!rateLimitMiddleware(`map-link:${auth.userId}`, { maxTokens: 20, refillRate: 0.5, windowMs: 60_000 }).allowed) {
    return fail("Too many requests", "RATE_LIMITED", 429);
  }
  const text = new URL(request.url).searchParams.get("url") ?? "";
  const found = text.length <= 2000 ? await followMapLink(text).catch(() => null) : null;
  return found ? Response.json(found, { headers }) : fail("No place in this link", "NOT_FOUND", 404);
}
