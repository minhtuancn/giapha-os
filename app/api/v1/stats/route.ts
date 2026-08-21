import { NextRequest } from "next/server";
import { validateApiKey } from "@/utils/validateApiKey";
import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "GET, OPTIONS") });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, OPTIONS") });
}

export async function GET(request: NextRequest) {
  const familyId = request.headers ? request.headers.get("x-family-id") || undefined : undefined;
  // Try JWT auth first (web dashboard), then fall back to API key (external clients)
  const jwtAuth = await verifyAuth(request);
  if (!jwtAuth.valid) {
    const apiAuth = await validateApiKey(request);
    if (!apiAuth.valid) {
      return errorResponse(request, apiAuth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
    }
  }
  // Tenant isolation: without a resolved family the query would scan every
  // family — reject instead of leaking aggregate data.
  if (!jwtAuth.familyId && !familyId) {
    return errorResponse(request, "Missing family context — include x-family-id", "FORBIDDEN", 403);
  }

  const db = getDb(familyId);

  const { data: persons, error } = await db
    .from("persons")
    .select("id, gender, generation, is_deceased")
    .execute();

  if (error) {
    return errorResponse(request, "Failed to fetch statistics", "DB_ERROR", 500);
  }

  const all = persons ?? [];
  const total = all.length;

  const byGender = all.reduce(
    (acc, p) => {
      const key = (p.gender as string) ?? "other";
      acc[key] = (acc[key] ?? 0) + 1;
      return acc;
    },
    {} as Record<string, number>,
  );

  const byGeneration = all.reduce(
    (acc, p) => {
      if (p.generation != null) {
        const key = String(p.generation);
        acc[key] = (acc[key] ?? 0) + 1;
      }
      return acc;
    },
    {} as Record<string, number>,
  );

  const deceased = all.filter((p) => p.is_deceased).length;
  const alive = total - deceased;

  return Response.json(
    {
      total,
      by_gender: byGender,
      by_generation: byGeneration,
      alive,
      deceased,
    },
    {
      status: 200,
      headers: {
        ...getCorsHeaders(request, "GET, OPTIONS"),
        "Cache-Control": "private, max-age=30, stale-while-revalidate=60",
      },
    }
  );
}
