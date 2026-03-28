import { NextRequest } from "next/server";
import { validateApiKey } from "@/utils/validateApiKey";
import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";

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
  let authed = false;
  const jwtAuth = await verifyAuth(request);
  if (jwtAuth.valid) {
    authed = true;
  } else {
    const apiAuth = await validateApiKey(request);
    if (apiAuth.valid) {
      authed = true;
    } else {
      return errorResponse(request, apiAuth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
    }
  }

  try {
    const url = new URL(request.url);
    const q = url.searchParams.get("q");
    const limitParam = url.searchParams.get("limit") || "100";
    const limit = Math.min(parseInt(limitParam), 500); // Cap at 500

    if (!q || q.trim().length === 0) {
      return errorResponse(
        request,
        "Missing required query parameter: q",
        "VALIDATION_ERROR",
        400
      );
    }

    const db = getDb();
    const searchTerm = `%${q.trim()}%`;

    // Search using ilike for case-insensitive partial matching
    const { data: persons, error } = await db
      .from("persons")
      .select("id, full_name, birth_year, gender, avatar_url, generation")
      .ilike("full_name", searchTerm)
      .limit(limit)
      .execute();

    if (error) {
      console.error("DB error:", error);
      return errorResponse(request, "Failed to search persons", "DB_ERROR", 500);
    }

    return jsonResponse(request, {
      query: q,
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
