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

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  const isAdminLevel = isFamilyEditor(auth);
  if (!isAdminLevel) return errorResponse(request, "Insufficient permissions", "FORBIDDEN", 403);

  const { id } = await params;
  try {
    const body = await request.json();
    const updates: Record<string, unknown> = {};
    for (const key of ["name", "description", "display_order", "color", "icon", "root_person_id"]) {
      if (key in body) updates[key] = body[key];
    }
    if ("name" in updates && !(typeof updates.name === "string" && updates.name.trim())) return errorResponse(request, "Branch name required", "VALIDATION_ERROR", 400);
    const db = getDb(tenantScope(auth));
    const { data, error } = await db.from("branches").update(updates).eq("id", id).select("*").single();
    if (isMissingRowError(error)) return errorResponse(request, "Branch not found", "NOT_FOUND", 404);
    if (error) return errorResponse(request, "Failed to update branch", "DB_ERROR", 500);
    return jsonResponse(request, { branch: data });
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  const isAdminLevel = isFamilyEditor(auth);
  if (!isAdminLevel) return errorResponse(request, "Admin only", "FORBIDDEN", 403);

  const { id } = await params;
  try {
    const db = getDb(tenantScope(auth));
    const { error } = await db.from("branches").delete().eq("id", id).execute();
    if (isMissingRowError(error)) return errorResponse(request, "Branch not found", "NOT_FOUND", 404);
    if (error) return errorResponse(request, "Failed to delete branch", "DB_ERROR", 500);
    return new Response(null, { status: 204, headers: getCorsHeaders(request, "PATCH, DELETE, OPTIONS") });
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}
