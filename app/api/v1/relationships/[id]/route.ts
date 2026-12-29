import { logLink } from "@/utils/auditLog";
import { NextRequest } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { isFamilyEditor, tenantScope } from "@/utils/api/permissions";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import { isMissingRowError } from "@/lib/db/types";

function jsonResponse(request: Request, data: unknown, status = 200) {
  return Response.json(data, { status, headers: getCorsHeaders(request, "PATCH, DELETE, OPTIONS") });
}

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "PATCH, DELETE, OPTIONS") });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "PATCH, DELETE, OPTIONS") });
}

const ALLOWED_UPDATE_FIELDS = ["note", "marriage_order", "marriage_start_year", "marriage_end_year"];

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

    const updateData: Record<string, unknown> = {};
    for (const key of ALLOWED_UPDATE_FIELDS) {
      if (key in body) {
        updateData[key] = body[key];
      }
    }

    if (Object.keys(updateData).length === 0) {
      return errorResponse(request, "No valid fields to update", "VALIDATION_ERROR", 400);
    }

    const db = getDb(tenantScope(auth));

    const { data: updated, error } = await db
      .from("relationships")
       
      .update(updateData as Record<string, any>)
      .eq("id", id)
      .select("*")
      .single();

    if (isMissingRowError(error)) {
      return errorResponse(request, "Relationship not found", "NOT_FOUND", 404);
    }
    if (error) {
      console.error("DB error:", error);
      return errorResponse(request, "Failed to update relationship", "DB_ERROR", 500);
    }

    if (!updated) {
      return errorResponse(request, "Relationship not found", "NOT_FOUND", 404);
    }

    return jsonResponse(request, updated);
  } catch (err) {
    console.error("Error updating relationship:", err);
    return errorResponse(
      request,
      err instanceof Error ? err.message : "Internal server error",
      "INTERNAL_ERROR",
      500
    );
  }
}

export async function DELETE(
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

    if (!id) {
      return errorResponse(
        request,
        "Missing required path parameter: id",
        "VALIDATION_ERROR",
        400
      );
    }

    const db = getDb(tenantScope(auth));

    // Verify relationship exists
    const { data: rel } = await db
      .from("relationships")
      .select("id, family_id, person_a, person_b, type")
      .eq("id", id)
      .single();

    if (!rel) {
      return errorResponse(request, "Relationship not found", "NOT_FOUND", 404);
    }

    // Delete relationship
    const { error } = await db
      .from("relationships")
      .delete()
      .eq("id", id)
      .execute();

    if (error) {
      console.error("DB error:", error);
      return errorResponse(request, "Failed to delete relationship", "DB_ERROR", 500);
    }

    await logLink({ userId: auth.userId, familyId: rel.family_id }, rel, "removed");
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
