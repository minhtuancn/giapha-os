import { validateApiKey } from "@/utils/validateApiKey";
import { createApiSupabaseClient } from "@/utils/supabase/api";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, PATCH, OPTIONS",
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

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await validateApiKey(request);
  if (!auth.valid) {
    return errorResponse(auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }

  try {
    const { id } = await params;

    const supabase = createApiSupabaseClient();

    const { data: details, error } = await supabase
      .from("person_details_private")
      .select("*")
      .eq("person_id", id)
      .single();

    if (error && error.code !== "PGRST116") {
      // PGRST116 = no rows found, which is acceptable
      console.error("Supabase error:", error);
      return errorResponse("Failed to fetch details", "DB_ERROR", 500);
    }

    return jsonResponse(details || {});
  } catch (err) {
    console.error("Error fetching person details:", err);
    return errorResponse(
      err instanceof Error ? err.message : "Internal server error",
      "INTERNAL_ERROR",
      500
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await validateApiKey(request);
  if (!auth.valid) {
    return errorResponse(auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }

  try {
    const { id } = await params;
    const body = await request.json();

    const supabase = createApiSupabaseClient();

    // Upsert person_details_private (insert if not exists, update if exists)
    const { data: result, error } = await supabase
      .from("person_details_private")
      .upsert(
        {
          person_id: id,
          ...body,
        },
        { onConflict: "person_id" }
      )
      .select()
      .single();

    if (error) {
      console.error("Supabase error:", error);
      return errorResponse("Failed to update details", "DB_ERROR", 500);
    }

    return jsonResponse(result, 200);
  } catch (err) {
    console.error("Error updating person details:", err);
    return errorResponse(
      err instanceof Error ? err.message : "Internal server error",
      "INTERNAL_ERROR",
      500
    );
  }
}
