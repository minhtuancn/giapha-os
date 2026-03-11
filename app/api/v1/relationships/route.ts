import { validateApiKey } from "@/utils/validateApiKey";
import { createApiSupabaseClient } from "@/utils/supabase/api";
import { getCorsHeaders } from "@/utils/api/cors";

function jsonResponse(request: Request, data: unknown, status = 200) {
  return Response.json(data, { status, headers: getCorsHeaders(request, "POST, DELETE, OPTIONS") });
}

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "POST, DELETE, OPTIONS") });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "POST, DELETE, OPTIONS") });
}

export async function POST(request: Request) {
  const auth = await validateApiKey(request);
  if (!auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }

  try {
    const body = await request.json();
    const { person_a, person_b, type, note, marriage_order } = body;

    // Validation
    if (!person_a || !person_b || !type) {
      return errorResponse(
        request,
        "Missing required fields: person_a, person_b, type",
        "VALIDATION_ERROR",
        400
      );
    }

    if (person_a === person_b) {
      return errorResponse(
        request,
        "A person cannot have a relationship with themselves",
        "VALIDATION_ERROR",
        400
      );
    }

    const supabase = createApiSupabaseClient();

    // Verify both persons exist
    const { data: personA } = await supabase
      .from("persons")
      .select("id")
      .eq("id", person_a)
      .single();

    const { data: personB } = await supabase
      .from("persons")
      .select("id")
      .eq("id", person_b)
      .single();

    if (!personA || !personB) {
      return errorResponse(
        request,
        "One or both persons not found",
        "NOT_FOUND",
        404
      );
    }

    // Check if relationship already exists (kiểm tra cả hai chiều)
    const [{ data: fwd }, { data: rev }] = await Promise.all([
      supabase.from("relationships").select("id").eq("person_a", person_a).eq("person_b", person_b).maybeSingle(),
      supabase.from("relationships").select("id").eq("person_a", person_b).eq("person_b", person_a).maybeSingle(),
    ]);
    const existingRel = fwd ?? rev;

    if (existingRel) {
      return errorResponse(
        request,
        "Relationship between these persons already exists",
        "CONFLICT",
        409
      );
    }

    // Create relationship
    const relationshipData: Record<string, any> = {
      person_a,
      person_b,
      type,
    };

    if (note) relationshipData.note = note;
    if (marriage_order !== undefined) relationshipData.marriage_order = marriage_order;

    const { data: newRel, error } = await supabase
      .from("relationships")
      .insert([relationshipData])
      .select()
      .single();

    if (error) {
      console.error("Supabase error:", error);
      return errorResponse(
        request,
        "Failed to create relationship",
        "DB_ERROR",
        500
      );
    }

    return jsonResponse(request, { relationship: newRel }, 201);
  } catch (err) {
    console.error("Error creating relationship:", err);
    return errorResponse(
      request,
      err instanceof Error ? err.message : "Internal server error",
      "INTERNAL_ERROR",
      500
    );
  }
}

export async function DELETE(request: Request) {
  const auth = await validateApiKey(request);
  if (!auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }

  try {
    const url = new URL(request.url);
    const id = url.searchParams.get("id");

    if (!id) {
      return errorResponse(
        request,
        "Missing required query parameter: id",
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

    return jsonResponse(request, { success: true }, 204);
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
