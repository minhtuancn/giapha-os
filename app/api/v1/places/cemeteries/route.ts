import { type NextRequest } from "next/server";
import { CEMETERY_KINDS } from "@/lib/graves/overview";
import { searchCemeteries } from "@/lib/places/cemeteries";
import { readCoordinates } from "@/lib/places/coordinates";
import { getCorsHeaders } from "@/utils/api/cors";
import { getClientIp, rateLimitMiddleware } from "@/utils/api/rateLimit";

export async function OPTIONS(request: NextRequest) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request) });
}

/** Known cemeteries by name or near a place: `?q=liệt sĩ Giao Thủy`, `?at=20.2,106.4`, `&kind=martyrs`. */
export async function GET(request: NextRequest) {
  const headers = getCorsHeaders(request);
  if (!rateLimitMiddleware(`cemeteries:${getClientIp(request)}`, { maxTokens: 120, refillRate: 2, windowMs: 60_000 }).allowed) {
    return Response.json({ error: "Too many requests", code: "RATE_LIMITED" }, { status: 429, headers: { "Retry-After": "60", ...headers } });
  }
  const params = new URL(request.url).searchParams;
  return Response.json(
    searchCemeteries({
      q: params.get("q") ?? "",
      at: readCoordinates(params.get("at") ?? ""),
      kind: CEMETERY_KINDS.find((kind) => kind === params.get("kind")) ?? null,
    }),
    { headers },
  );
}
