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

    const canManageLineage = Boolean(auth.familyId) && (
      auth.userRole === "owner" ||
      auth.userRole === "admin" ||
      auth.userRole === "editor" ||
      auth.profileRole === "admin" ||
      auth.profileRole === "editor"
    );

    return jsonResponse(request, {
      profile: profileRes.data || null,
      preferences: prefsRes.data || null,
      permissions: { canManageLineage },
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

    const db = getDb(familyId);

    // Optional preferences update (e.g. default_family_id for the personal
    // home page). Upsert the user_preferences row.
    const prefs = (body?.preferences ?? {}) as Record<string, unknown>;
    const prefsUpdates: Record<string, unknown> = {};
    if ("default_family_id" in prefs) {
      const targetFamilyId = prefs.default_family_id as string | null;
      // Only allow families the user is a member of (null clears the default).
      if (targetFamilyId && !(auth.familyIds ?? []).includes(targetFamilyId)) {
        return errorResponse(request, "Not a member of this family", "FORBIDDEN", 403);
      }
      prefsUpdates.default_family_id = targetFamilyId;
    }
    if ("default_branch_id" in prefs) {
      prefsUpdates.default_branch_id = prefs.default_branch_id as string | null;
    }
    if ("default_root_person_id" in prefs) {
      prefsUpdates.default_root_person_id = prefs.default_root_person_id as string | null;
    }

    if (Object.keys(updates).length > 0) {
      const { error } = await db.from("profiles").update(updates).eq("id", auth.userId).execute();
      if (error) {
        return errorResponse(request, "Update failed", "DB_ERROR", 500);
      }
    }

    if (Object.keys(prefsUpdates).length > 0) {
      // Ensure a preferences row exists, then update it.
      const { data: existing } = await db.from("user_preferences").select("user_id").eq("user_id", auth.userId).maybeSingle();
      let prefError: unknown = null;
      if (existing) {
        const res = await db.from("user_preferences").update(prefsUpdates).eq("user_id", auth.userId).execute();
        prefError = res.error;
      } else {
        const res = await db.from("user_preferences").insert([{ user_id: auth.userId, ...prefsUpdates }]).execute();
        prefError = res.error;
      }
      if (prefError) {
        return errorResponse(request, "Preferences update failed", "DB_ERROR", 500);
      }
    }

    if (Object.keys(updates).length === 0 && Object.keys(prefsUpdates).length === 0) {
      return errorResponse(request, "No valid fields to update", "VALIDATION_ERROR", 400);
    }

    return jsonResponse(request, { message: "Profile updated" });
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}
