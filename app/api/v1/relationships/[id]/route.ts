import { validateApiKey } from "@/utils/validateApiKey";
import { createApiSupabaseClient } from "@/utils/supabase/api";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "DELETE, OPTIONS",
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

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await validateApiKey(request);
  if (!auth.valid) {
    return errorResponse(auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }

  try {
    const { id } = await params;

    if (!id) {
      return errorResponse(
        "Missing required path parameter: id",
        "VALIDATION_ERROR",
        400
      );
    }

    const supabase = createApiSupabaseClient();

    // Verify relationship exists
    const { data: rel } = await supabase
      .from("relationships")
      .select("id")
      .eq("id", id)
      .single();

    if (!rel) {
      return errorResponse("Relationship not found", "NOT_FOUND", 404);
    }

    // Delete relationship
    const { error } = await supabase
      .from("relationships")
      .delete()
      .eq("id", id);

    if (error) {
      console.error("Supabase error:", error);
      return errorResponse("Failed to delete relationship", "DB_ERROR", 500);
    }

    return new Response(null, { status: 204, headers: CORS_HEADERS });
  } catch (err) {
    console.error("Error deleting relationship:", err);
    return errorResponse(
      err instanceof Error ? err.message : "Internal server error",
      "INTERNAL_ERROR",
      500
    );
  }
}
