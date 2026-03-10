import { validateApiKey } from "@/utils/validateApiKey";
import { createApiSupabaseClient } from "@/utils/supabase/api";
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

export async function GET(request: Request) {
  const auth = await validateApiKey(request);
  if (!auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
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

    const supabase = createApiSupabaseClient();

    // Build query
    let query = supabase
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

    const { data: duplicates, error } = await query;

    if (error) {
      console.error("Supabase error:", error);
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
