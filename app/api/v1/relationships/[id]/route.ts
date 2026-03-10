import { validateApiKey } from "@/utils/validateApiKey";
import { createApiSupabaseClient } from "@/utils/supabase/api";
import { getCorsHeaders } from "@/utils/api/cors";

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "DELETE, OPTIONS") });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "DELETE, OPTIONS") });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await validateApiKey(request);
  if (!auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }

  try {
    const { id } = await params;

    if (!id) {
      return errorResponse(
        request,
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
      return errorResponse(request, "Relationship not found", "NOT_FOUND", 404);
    }

    // Delete relationship
    const { error } = await supabase
      .from("relationships")
      .delete()
      .eq("id", id);

    if (error) {
      console.error("Supabase error:", error);
      return errorResponse(request, "Failed to delete relationship", "DB_ERROR", 500);
    }

    return new Response(null, { status: 204, headers: getCorsHeaders(request, "DELETE, OPTIONS") });
  } catch (err) {
    console.error("Error deleting relationship:", err);
    return errorResponse(
      request,
      err instanceof Error ? err.message : "Internal server error",
      "INTERNAL_ERROR",
      500
    );
  }
}
