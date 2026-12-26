import { NextRequest } from "next/server";
import { validateApiKey } from "@/utils/validateApiKey";
import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import { tenantScope } from "@/utils/api/permissions";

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
  const apiKeyFamily = request.headers.get("x-family-id") || undefined;
  const scope = jwtAuth.valid ? tenantScope(jwtAuth) : apiKeyFamily;
  if (!jwtAuth.valid) {
    const apiAuth = await validateApiKey(request);
    if (!apiAuth.valid) {
      return errorResponse(request, apiAuth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
    }
    // The key is instance-wide, so it must always name the family it reads.
    if (!apiKeyFamily) {
      return errorResponse(request, "Missing family context — include x-family-id", "FORBIDDEN", 403);
    }
  }

  try {
    const url = new URL(request.url);
    const name = url.searchParams.get("name");
    const yearParam = url.searchParams.get("year");

    if (!name || name.trim().length === 0) {
      return errorResponse(
        request,
        "Missing required parameter: name",
        "VALIDATION_ERROR",
        400
      );
    }

    const db = getDb(scope);

    // Build query
    let query = db
      .from("persons")
      .select("id, full_name, birth_year, gender")
      .ilike("full_name", `%${name.trim()}%`)
      .limit(5);

    // Add birth year filter if provided
    if (yearParam && yearParam.trim() !== "") {
      const year = parseInt(yearParam);
      if (!isNaN(year)) {
        query = query.eq("birth_year", year);
      }
    }

    const { data: duplicates, error } = await query.execute();

    if (error) {
      console.error("DB error:", error);
      return errorResponse(request, "Failed to check duplicates", "DB_ERROR", 500);
    }

    return jsonResponse(request, {
      duplicates: duplicates || [],
      count: duplicates?.length || 0,
    });
  } catch (err) {
    console.error("Error checking duplicates:", err);
    return errorResponse(
      request,
      err instanceof Error ? err.message : "Internal server error",
      "INTERNAL_ERROR",
      500
    );
  }
}
