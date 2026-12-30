import { type NextRequest } from "next/server";
import { isLatitude, isLongitude } from "@/lib/graves/plan";
import { askOpenMap } from "@/lib/places/open-map-service";
import { verifyAuth } from "@/utils/api/auth";
import { getCorsHeaders } from "@/utils/api/cors";
import { rateLimitMiddleware } from "@/utils/api/rateLimit";

export async function OPTIONS(request: NextRequest) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request) });
}

/** What the open map shows of the cemetery at `?at=21.02,105.85`, to put into a drawing. */
export async function GET(request: NextRequest) {
  const headers = getCorsHeaders(request);
  const fail = (error: string, code: string, status: number) => Response.json({ error, code }, { status, headers });
  const auth = await verifyAuth(request);
  if (!auth.valid || !auth.userId) return fail("Unauthorized", "UNAUTHORIZED", 401);
  if (!rateLimitMiddleware(`open-map:${auth.userId}`, { maxTokens: 10, refillRate: 0.1, windowMs: 60_000 }).allowed) {
    return fail("Too many requests", "RATE_LIMITED", 429);
  }
  const [lat, lng] = (new URL(request.url).searchParams.get("at") ?? "").split(",").map((part) => (part.trim() ? Number(part) : NaN));
  if (!isLatitude(lat) || !isLongitude(lng) || Number.isNaN(lat + lng)) return fail("Coordinates needed", "VALIDATION_ERROR", 400);
  try {
    const found = await askOpenMap([lat, lng]);
    return found ? Response.json(found, { headers }) : fail("No cemetery is drawn there", "NOT_FOUND", 404);
  } catch {
    return fail("The open map does not answer", "UNAVAILABLE", 503);
  }
}
