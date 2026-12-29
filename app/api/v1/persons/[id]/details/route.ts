import { NextRequest } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { isFamilyEditor, tenantScope } from "@/utils/api/permissions";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import { isMissingRowError } from "@/lib/db/types";
import { detailChangesOf } from "@/lib/history/changes";
import { logAudit } from "@/utils/auditLog";

function jsonResponse(request: Request, data: unknown, status = 200) {
  return Response.json(data, { status, headers: getCorsHeaders(request, "GET, PATCH, OPTIONS") });
}

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "GET, PATCH, OPTIONS") });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, PATCH, OPTIONS") });
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }
  const isAdminLevel = isFamilyEditor(auth);
  if (!isAdminLevel) {
    return errorResponse(request, "Insufficient permissions", "FORBIDDEN", 403);
  }

  try {
    const { id } = await params;

    const db = getDb(tenantScope(auth));

    const { data: details, error } = await db
      .from("person_details_private")
      .select("*")
      .eq("person_id", id)
      .maybeSingle();

    if (error) {
      console.error("DB error:", error);
      return errorResponse(request, "Failed to fetch details", "DB_ERROR", 500);
    }

    return jsonResponse(request, details || {});
  } catch (err) {
    console.error("Error fetching person details:", err);
    return errorResponse(
      request,
      "Internal server error",
      "INTERNAL_ERROR",
      500
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }
  const isAdminLevel = isFamilyEditor(auth);
  if (!isAdminLevel) {
    return errorResponse(request, "Insufficient permissions", "FORBIDDEN", 403);
  }

  try {
    const { id } = await params;
    const body = await request.json();

    const ALLOWED_DETAIL_FIELDS = [
      "biography", "work_history", "education_history", "awards",
      "career_description", "national_id", "national_id_verified",
      "phone_number", "occupation", "current_residence",
    ];
    const filteredBody: Record<string, unknown> = {};
    for (const key of ALLOWED_DETAIL_FIELDS) {
      if (key in body) filteredBody[key] = body[key];
    }

    const db = getDb(tenantScope(auth));

    const { data: before } = await db.from("person_details_private").select("*").eq("person_id", id).maybeSingle();

    // Upsert person_details_private (insert if not exists, update if exists)
    const { data: result, error } = await db
      .from("person_details_private")
      .upsert(
        {
          person_id: id,
          ...filteredBody,
        },
        { onConflict: "person_id" }
      )
      .select()
      .single();

    if (isMissingRowError(error)) {
      return errorResponse(request, "Person not found", "NOT_FOUND", 404);
    }
    if (error) {
      console.error("DB error:", error);
      return errorResponse(request, "Failed to update details", "DB_ERROR", 500);
    }

    const changes = detailChangesOf((before ?? {}) as Record<string, unknown>, (result ?? {}) as Record<string, unknown>);
    if (changes.length) {
      const { data: person } = await db.from("persons").select("full_name, family_id").eq("id", id).maybeSingle();
      const { full_name, family_id } = (person ?? {}) as { full_name?: string; family_id?: string };
      await logAudit({ userId: auth.userId, familyId: family_id }, { personId: id, personName: full_name, action: "update", changes });
    }

    return jsonResponse(request, result, 200);
  } catch (err) {
    console.error("Error updating person details:", err);
    return errorResponse(
      request,
      "Internal server error",
      "INTERNAL_ERROR",
      500
    );
  }
}
