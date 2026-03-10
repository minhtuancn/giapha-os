import { NextRequest } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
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

// Allowed fields for persons table
const ALLOWED_FIELDS = [
  "full_name", "gender", "birth_year", "birth_month", "birth_day",
  "death_year", "death_month", "death_day",
  "lunar_birth_month", "lunar_birth_day", "lunar_death_month", "lunar_death_day",
  "is_deceased", "is_in_law", "birth_order", "generation",
  "other_names", "place_of_birth", "avatar_url", "note",
  "birth_name", "common_name", "saint_name",
  "religion", "religious_title", "civil_title",
  "career_description", "privacy_level", "branch_id",
  "marital_status", "national_id",
];

function pickAllowed(body: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const key of ALLOWED_FIELDS) {
    if (key in body) {
      result[key] = body[key];
    }
  }
  return result;
}

export async function POST(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }

  // Only admin and editor can create persons
  if (auth.userRole === "member") {
    return errorResponse(request, "Insufficient permissions", "FORBIDDEN", 403);
  }

  try {
    const body = await request.json();
    const { full_name, gender } = body;

    if (!full_name || !gender) {
      return errorResponse(request, "Missing required fields: full_name, gender", "VALIDATION_ERROR", 400);
    }

    if (!["male", "female", "other"].includes(gender)) {
      return errorResponse(request, "Invalid gender value", "VALIDATION_ERROR", 400);
    }

    const personData = pickAllowed(body);
    if (typeof personData.full_name === "string") {
      personData.full_name = (personData.full_name as string).trim();
    }

    const supabase = createApiSupabaseClient();

    const { data: newPerson, error } = await supabase
      .from("persons")
      .insert([personData])
      .select("*")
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
