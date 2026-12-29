import { withGenerations } from "@/lib/tree/generations";
import { NextRequest } from "next/server";
import { validateApiKey } from "@/utils/validateApiKey";
import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import { tenantScope } from "@/utils/api/permissions";

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "GET, OPTIONS") });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, OPTIONS") });
}

export async function GET(request: NextRequest) {
  // Try JWT auth first (web dashboard), then fall back to API key (external clients)
  const jwtAuth = await verifyAuth(request);
  const apiKeyFamily = request.headers.get("x-family-id") || undefined;
  const scope = jwtAuth.valid ? tenantScope(jwtAuth) : apiKeyFamily;
  if (!jwtAuth.valid) {
    const apiAuth = await validateApiKey(request);
    if (!apiAuth.valid) {
      return errorResponse(request, apiAuth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
    }
  }
  // Tenant isolation: without a resolved family the query would scan every
  // family — reject instead of leaking aggregate data.
  if (jwtAuth.valid ? !jwtAuth.familyId : !apiKeyFamily) {
    return errorResponse(request, "Missing family context — include x-family-id", "FORBIDDEN", 403);
  }

  const db = getDb(scope);

  const [{ data: persons, error }, links] = await Promise.all([
    db.from("persons").select("id, gender, generation, birth_year, is_deceased").execute(),
    db.from("relationships").select("type, person_a, person_b").execute(),
  ]);

  if (error || links.error) {
    return errorResponse(request, "Failed to fetch statistics", "DB_ERROR", 500);
  }

  const all = withGenerations(persons ?? [], links.data ?? []);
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
        "Cache-Control": "private, no-cache",
      },
    }
  );
}
