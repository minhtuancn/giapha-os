import { NextRequest } from "next/server";
import { verifyAuth, hasFamilyAccess } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";

function jsonResponse(request: Request, data: unknown, status = 200) {
  return Response.json(data, { status, headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS") });
}
function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS") });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS") });
}

/**
 * Resolve the tenant family id from the authenticated request.
 * Tenant isolation: family id comes ONLY from the caller membership (header
 * validated by verifyAuth), never from a client-controlled query param.
 */
async function resolveFamilyId(request: NextRequest): Promise<{ familyId?: string; error?: { message: string; status: number } }> {
  const auth = await verifyAuth(request);
  if (!auth.valid) return { error: { message: auth.error ?? "Unauthorized", status: 401 } };
  if (!auth.familyId) return { error: { message: "Missing family context", status: 403 } };
  return { familyId: auth.familyId };
}

// GET /api/v1/cemeteries — list cemeteries of the caller family
export async function GET(request: NextRequest) {
  const { familyId, error } = await resolveFamilyId(request);
  if (error) return errorResponse(request, error.message, error.status === 401 ? "UNAUTHORIZED" : "FORBIDDEN", error.status);
  const db = getDb(familyId);
  const { data, error: dbError } = await db.from("cemeteries").select("*").order("name", { ascending: true }).execute();
  if (dbError) return errorResponse(request, "Failed to fetch cemeteries", "DB_ERROR", 500);
  return jsonResponse(request, { cemeteries: data || [] });
}

// POST /api/v1/cemeteries — create (admin/editor)
export async function POST(request: NextRequest) {
  const { familyId, error } = await resolveFamilyId(request);
  if (error) return errorResponse(request, error.message, error.status === 401 ? "UNAUTHORIZED" : "FORBIDDEN", error.status);
  const auth = await verifyAuth(request);
  const isAdminLevel = auth.userRole === "owner" || auth.userRole === "admin" || auth.userRole === "editor" || auth.profileRole === "admin" || auth.profileRole === "editor";
  if (!isAdminLevel) return errorResponse(request, "Insufficient permissions", "FORBIDDEN", 403);
  try {
    const body = await request.json();
    const name = (body.name || "").toString().trim();
    if (!name) return errorResponse(request, "Name required", "VALIDATION_ERROR", 400);
    const db = getDb(familyId);
    const { data, error: dbError } = await db.from("cemeteries").insert([{
      family_id: familyId,
      name,
      address: (body.address || "").toString(),
      gps_lat: body.gps_lat ?? null,
      gps_lng: body.gps_lng ?? null,
      image_url: (body.image_url || "").toString(),
      manager_name: (body.manager_name || "").toString(),
      manager_phone: (body.manager_phone || "").toString(),
      description: (body.description || "").toString(),
    }]).select("*").single();
    if (dbError) return errorResponse(request, "Failed to create cemetery", "DB_ERROR", 500);
    return jsonResponse(request, { cemetery: data }, 201);
  } catch { return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500); }
}

// DELETE /api/v1/cemeteries?id=xxx — delete
export async function DELETE(request: NextRequest) {
  const { familyId, error } = await resolveFamilyId(request);
  if (error) return errorResponse(request, error.message, error.status === 401 ? "UNAUTHORIZED" : "FORBIDDEN", error.status);
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return errorResponse(request, "id required", "VALIDATION_ERROR", 400);
  const auth = await verifyAuth(request);
  const isAdminLevel = auth.userRole === "owner" || auth.userRole === "admin" || auth.userRole === "editor" || auth.profileRole === "admin" || auth.profileRole === "editor";
  if (!isAdminLevel) return errorResponse(request, "Insufficient permissions", "FORBIDDEN", 403);
  try {
    const db = getDb(familyId);
    // Tenant isolation: ensure the target record belongs to the caller family.
    const { data: existing } = await db.from("cemeteries").select("family_id").eq("id", id).single();
    if (!existing || !hasFamilyAccess(auth, (existing as { family_id?: string | null }).family_id)) {
      return errorResponse(request, "Not a member of this family", "FORBIDDEN", 403);
    }
    const { error: dbError } = await db.from("cemeteries").delete().eq("id", id).execute();
    if (dbError) return errorResponse(request, "Failed to delete cemetery", "DB_ERROR", 500);
    return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS") });
  } catch { return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500); }
}
