import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import { unstable_cache } from "next/cache";
import { NextRequest } from "next/server";
import { rateLimitMiddleware, getClientIp } from "@/utils/api/rateLimit";

function getCachedCommunes(provinceId: number) {
  return unstable_cache(
    async () => {
      const db = getDb();
      const { data, error } = await db
        .from("communes")
        .select("id, province_id, name, code, type")
        .eq("province_id", provinceId)
        .order("name", { ascending: true })
        .execute();
      if (error) throw new Error(error);
      return data ?? [];
    },
    [`communes-province-${provinceId}`],
    { revalidate: 86400 },
  )();
}

export async function OPTIONS(request: NextRequest) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request) });
}

export async function GET(request: NextRequest) {
  const _familyId = request.headers ? request.headers.get("x-family-id") || undefined : undefined;
  const ip = getClientIp(request);
  const rateLimit = rateLimitMiddleware(`communes:${ip}`);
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

  try {
    const communes = await getCachedCommunes(provinceId);
    return Response.json(communes, {
      status: 200,
      headers: getCorsHeaders(request),
    });
  } catch {
    return Response.json(
      { error: "Failed to fetch communes", code: "INTERNAL_ERROR" },
      { status: 500, headers: getCorsHeaders(request) },
    );
  }
}
