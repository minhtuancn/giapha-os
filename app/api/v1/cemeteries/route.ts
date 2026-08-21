import { NextRequest } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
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

// GET /api/v1/cemeteries?family_id=xxx — list cemeteries
export async function GET(request: NextRequest) {
  const familyId = request.headers.get("x-family-id") || request.nextUrl.searchParams.get("family_id") || undefined;
  const db = getDb(familyId);
  const { data, error } = await db.from("cemeteries").select("*").order("name", { ascending: true }).execute();
  if (error) return errorResponse(request, "Failed to fetch cemeteries", "DB_ERROR", 500);
  return jsonResponse(request, { cemeteries: data || [] });
}

// POST /api/v1/cemeteries — create (admin/editor)
export async function POST(request: NextRequest) {
  const familyId = request.headers.get("x-family-id") || request.nextUrl.searchParams.get("family_id") || undefined;
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  const isAdminLevel = auth.userRole === "owner" || auth.userRole === "admin" || auth.userRole === "editor" || auth.profileRole === "admin" || auth.profileRole === "editor";
  if (!isAdminLevel) return errorResponse(request, "Insufficient permissions", "FORBIDDEN", 403);
  try {
    const body = await request.json();
    const name = (body.name || "").toString().trim();
    if (!name) return errorResponse(request, "Name required", "VALIDATION_ERROR", 400);
    const db = getDb(familyId);
    const { data, error } = await db.from("cemeteries").insert([{
      family_id: familyId ?? null,
      name,
      address: (body.address || "").toString(),
      gps_lat: body.gps_lat ?? null,
      gps_lng: body.gps_lng ?? null,
      image_url: (body.image_url || "").toString(),
      manager_name: (body.manager_name || "").toString(),
      manager_phone: (body.manager_phone || "").toString(),
      description: (body.description || "").toString(),
    }]).select("*").single();
    if (error) return errorResponse(request, "Failed to create cemetery", "DB_ERROR", 500);
    return jsonResponse(request, { cemetery: data }, 201);
  } catch { return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500); }
}

// DELETE /api/v1/cemeteries?id=xxx — delete
export async function DELETE(request: NextRequest) {
  const familyId = request.headers.get("x-family-id") || request.nextUrl.searchParams.get("family_id") || undefined;
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return errorResponse(request, "id required", "VALIDATION_ERROR", 400);
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  const isAdminLevel = auth.userRole === "owner" || auth.userRole === "admin" || auth.userRole === "editor" || auth.profileRole === "admin" || auth.profileRole === "editor";
  if (!isAdminLevel) return errorResponse(request, "Insufficient permissions", "FORBIDDEN", 403);
  try {
    const db = getDb(familyId);
    const { error } = await db.from("cemeteries").delete().eq("id", id).execute();
    if (error) return errorResponse(request, "Failed to delete cemetery", "DB_ERROR", 500);
    return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS") });
  } catch { return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500); }
}
