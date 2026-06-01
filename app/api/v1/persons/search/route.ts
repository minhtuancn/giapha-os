import { NextRequest } from "next/server";
import { validateApiKey } from "@/utils/validateApiKey";
import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import type { QueryBuilder } from "@/lib/db/types";

function jsonResponse(request: Request, data: unknown, status = 200) {
  return Response.json(data, { status, headers: getCorsHeaders(request, "GET, OPTIONS") });
}

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "GET, OPTIONS") });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, OPTIONS") });
}

export async function GET(request: NextRequest) {
  // Try JWT auth first (web dashboard), then fall back to API key (external clients)
  const jwtAuth = await verifyAuth(request);
  if (!jwtAuth.valid) {
    const apiAuth = await validateApiKey(request);
    if (!apiAuth.valid) {
      return errorResponse(request, apiAuth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
    }
  }

  try {
    const url = new URL(request.url);
    const q = url.searchParams.get("q");
    const limitParam = url.searchParams.get("limit") || "100";
    const limit = Math.min(parseInt(limitParam), 500);

    const birthYearMin = url.searchParams.get("birth_year_min");
    const birthYearMax = url.searchParams.get("birth_year_max");
    const generation = url.searchParams.get("generation");
    const isDeceased = url.searchParams.get("is_deceased");
    const gender = url.searchParams.get("gender");

    const db = getDb();
    let query: QueryBuilder = db
      .from("persons")
      .select("id, full_name, birth_year, gender, avatar_url, generation, is_deceased");

    if (q && q.trim().length > 0) {
      query = query.ilike("full_name", `%${q.trim()}%`);
    }

    if (birthYearMin) {
      query = query.gte("birth_year", parseInt(birthYearMin));
    }
    if (birthYearMax) {
      query = query.lte("birth_year", parseInt(birthYearMax));
    }
    if (generation && generation !== "all") {
      query = query.eq("generation", parseInt(generation));
    }
    if (isDeceased === "true" || isDeceased === "false") {
      query = query.eq("is_deceased", isDeceased === "true");
    }
    if (gender && gender !== "all") {
      query = query.eq("gender", gender);
    }

    const { data: persons, error } = await query
      .order("birth_year", { ascending: false, nullsFirst: false })
      .limit(limit)
      .execute();

    if (error) {
      console.error("DB error:", error);
      return errorResponse(request, "Failed to search persons", "DB_ERROR", 500);
    }

    return jsonResponse(request, {
      query: q || null,
      filters: { birthYearMin, birthYearMax, generation, isDeceased, gender },
      count: persons?.length || 0,
      persons: persons || [],
    });
  } catch (err) {
    console.error("Error searching persons:", err);
    return errorResponse(
      request,
      err instanceof Error ? err.message : "Internal server error",
      "INTERNAL_ERROR",
      500
    );
  }
}
