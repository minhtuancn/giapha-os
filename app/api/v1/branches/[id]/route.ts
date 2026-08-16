import { NextRequest } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";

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
  const familyId = request.headers ? request.headers.get("x-family-id") || undefined : undefined;
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  const isAdminLevel = auth.userRole === "owner" || auth.userRole === "admin" || auth.userRole === "editor" || auth.profileRole === "admin" || auth.profileRole === "editor";
  if (!isAdminLevel) return errorResponse(request, "Insufficient permissions", "FORBIDDEN", 403);

  const { id } = await params;
  try {
    const body = await request.json();
    const updates: Record<string, unknown> = {};
    for (const key of ["name", "description", "display_order", "color", "icon"]) {
      if (key in body) updates[key] = body[key];
    }
    const db = getDb(familyId);
    const { data, error } = await db.from("branches").update(updates).eq("id", id).select("*").single();
    if (error) return errorResponse(request, "Failed to update branch", "DB_ERROR", 500);
    return jsonResponse(request, { branch: data });
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const familyId = request.headers ? request.headers.get("x-family-id") || undefined : undefined;
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  const isAdminLevel = auth.userRole === "owner" || auth.userRole === "admin" || auth.userRole === "editor" || auth.profileRole === "admin" || auth.profileRole === "editor";
  if (!isAdminLevel) return errorResponse(request, "Admin only", "FORBIDDEN", 403);

  const { id } = await params;
  try {
    const db = getDb(familyId);
    const { error } = await db.from("branches").delete().eq("id", id).execute();
    if (error) return errorResponse(request, "Failed to delete branch", "DB_ERROR", 500);
    return new Response(null, { status: 204, headers: getCorsHeaders(request, "PATCH, DELETE, OPTIONS") });
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}
