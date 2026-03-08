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
    const q = url.searchParams.get("q");
    const limitParam = url.searchParams.get("limit") || "100";
    const limit = Math.min(parseInt(limitParam), 500); // Cap at 500

    if (!q || q.trim().length === 0) {
      return errorResponse(
        "Missing required query parameter: q",
        "VALIDATION_ERROR",
        400
      );
    }

    const supabase = createApiSupabaseClient();
    const searchTerm = `%${q.trim()}%`;

    // Search using ilike for case-insensitive partial matching
    const { data: persons, error } = await supabase
      .from("persons")
      .select("id, full_name, birth_year, gender, avatar_url, generation")
      .ilike("full_name", searchTerm)
      .limit(limit);

    if (error) {
      console.error("Supabase error:", error);
      return errorResponse("Failed to search persons", "DB_ERROR", 500);
    }

    return jsonResponse({
      query: q,
      count: persons?.length || 0,
      persons: persons || [],
    });
  } catch (err) {
    console.error("Error searching persons:", err);
    return errorResponse(
      err instanceof Error ? err.message : "Internal server error",
      "INTERNAL_ERROR",
      500
    );
  }
}
