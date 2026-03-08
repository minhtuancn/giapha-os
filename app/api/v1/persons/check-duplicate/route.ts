import { validateApiKey } from "@/utils/validateApiKey";
import { createApiSupabaseClient } from "@/utils/supabase/api";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
};

function jsonResponse(data: unknown, status = 200) {
  return Response.json(data, { status, headers: CORS_HEADERS });
}

function errorResponse(error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: CORS_HEADERS });
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(request: Request) {
  const auth = await validateApiKey(request);
  if (!auth.valid) {
    return errorResponse(auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }

  try {
    const url = new URL(request.url);
    const name = url.searchParams.get("name");
    const yearParam = url.searchParams.get("year");

    if (!name || name.trim().length === 0) {
      return errorResponse(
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
      return errorResponse("Failed to check duplicates", "DB_ERROR", 500);
    }

    return jsonResponse({
      duplicates: duplicates || [],
      count: duplicates?.length || 0,
    });
  } catch (err) {
    console.error("Error checking duplicates:", err);
    return errorResponse(
      err instanceof Error ? err.message : "Internal server error",
      "INTERNAL_ERROR",
      500
    );
  }
}
