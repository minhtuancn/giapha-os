import { NextRequest } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";

const ALLOWED_METHODS = "GET, PATCH, OPTIONS";

function jsonResponse(request: Request, data: unknown, status = 200) {
  return Response.json(data, { status, headers: getCorsHeaders(request, ALLOWED_METHODS) });
}

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, ALLOWED_METHODS) });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, ALLOWED_METHODS) });
}

export async function GET(request: NextRequest) {
  const familyId = request.headers ? request.headers.get("x-family-id") || undefined : undefined;
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }

  try {
    const db = getDb(familyId);

    const [profileRes, prefsRes] = await Promise.all([
      db
        .from("profiles")
        .select("id, role, is_active, account_status, linked_person_id, onboarding_completed")
        .eq("id", auth.userId!)
        .single(),
      db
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

export async function PATCH(request: NextRequest) {
  const familyId = request.headers ? request.headers.get("x-family-id") || undefined : undefined;
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }

  try {
    const body = await request.json();
    const ALLOWED = ["linked_person_id", "onboarding_completed"];
    const updates: Record<string, unknown> = {};
    for (const key of ALLOWED) {
      if (key in body) updates[key] = body[key];
    }

    if (Object.keys(updates).length === 0) {
      return errorResponse(request, "No valid fields to update", "VALIDATION_ERROR", 400);
    }

    const db = getDb(familyId);
    const { error } = await db.from("profiles").update(updates).eq("id", auth.userId).execute();
    if (error) {
      return errorResponse(request, "Update failed", "DB_ERROR", 500);
    }

    return jsonResponse(request, { message: "Profile updated" });
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}
