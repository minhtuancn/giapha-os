import { validateApiKey } from "@/utils/validateApiKey";
import { createApiSupabaseClient } from "@/utils/supabase/api";
import { getCorsHeaders } from "@/utils/api/cors";

function jsonResponse(request: Request, data: unknown, status = 200) {
  return Response.json(data, { status, headers: getCorsHeaders(request, "POST, OPTIONS") });
}

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "POST, OPTIONS") });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "POST, OPTIONS") });
}

export async function POST(request: Request) {
  const auth = await validateApiKey(request);
  if (!auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }

  try {
    const body = await request.json();
    const { full_name, gender, birth_year } = body;

    // Validation
    if (!full_name || !gender) {
      return errorResponse(
        request,
        "Missing required fields: full_name, gender",
        "VALIDATION_ERROR",
        400
      );
    }

    if (!["male", "female", "other"].includes(gender)) {
      return errorResponse(
        request,
        "Invalid gender value (must be male, female, or other)",
        "VALIDATION_ERROR",
        400
      );
    }

    const supabase = createApiSupabaseClient();

    const personData: Record<string, any> = {
      full_name: full_name.trim(),
      gender,
    };

    if (birth_year !== undefined && birth_year !== null) {
      const year = parseInt(birth_year);
      if (!isNaN(year)) {
        personData.birth_year = year;
      }
    }

    const { data: newPerson, error } = await supabase
      .from("persons")
      .insert([personData])
      .select("id, full_name, gender, birth_year")
      .single();

    if (error) {
      console.error("Supabase error:", error);
      return errorResponse(request, "Failed to create person", "DB_ERROR", 500);
    }

    return jsonResponse(request, { person: newPerson }, 201);
  } catch (err) {
    console.error("Error creating person:", err);
    return errorResponse(
      request,
      err instanceof Error ? err.message : "Internal server error",
      "INTERNAL_ERROR",
      500
    );
  }
}
