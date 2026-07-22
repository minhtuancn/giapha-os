import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import { unstable_cache } from "next/cache";
import { NextRequest } from "next/server";
import { rateLimitMiddleware, getClientIp } from "@/utils/api/rateLimit";

const getCachedProvinces = unstable_cache(
  async () => {
    const db = getDb();
    const { data, error } = await db
      .from("provinces")
      .select("id, name, code")
      .order("name", { ascending: true })
      .execute();
    if (error) throw new Error(error);
    return data ?? [];
  },
  ["provinces-all"],
  { revalidate: 86400 },
);

export async function OPTIONS(request: NextRequest) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request) });
}

export async function GET(request: NextRequest) {
  const _familyId = request.headers ? request.headers.get("x-family-id") || undefined : undefined;
  const ip = getClientIp(request);
  const rateLimit = rateLimitMiddleware(`provinces:${ip}`);
  if (!rateLimit.allowed) {
    return Response.json(
      { error: "Too many requests", code: "RATE_LIMITED" },
      {
        status: 429,
        headers: { "Retry-After": "60", ...getCorsHeaders(request) },
      },
    );
  }

  try {
    const provinces = await getCachedProvinces();
    return Response.json(provinces, {
      status: 200,
      headers: getCorsHeaders(request),
    });
  } catch {
    return Response.json(
      { error: "Failed to fetch provinces", code: "INTERNAL_ERROR" },
      { status: 500, headers: getCorsHeaders(request) },
    );
  }
}
