import { NextRequest } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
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

export async function GET(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }

  try {
    const supabase = createApiSupabaseClient();

    const [profileRes, prefsRes] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, role, is_active, account_status, linked_person_id, onboarding_completed")
        .eq("id", auth.userId!)
        .single(),
      supabase
        .from("user_preferences")
        .select("default_root_person_id, default_branch_id, tree_view_mode")
        .eq("user_id", auth.userId!)
        .single(),
    ]);

    return jsonResponse(request, {
      profile: profileRes.data || null,
      preferences: prefsRes.data || null,
    });
  } catch (err) {
    console.error("Error fetching user data:", err);
    return errorResponse(
      request,
      err instanceof Error ? err.message : "Internal server error",
      "INTERNAL_ERROR",
      500
    );
  }
}
