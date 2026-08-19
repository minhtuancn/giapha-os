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

// GET /api/v1/gallery/albums?family_id=xxx — list albums
export async function GET(request: NextRequest) {
  const headerFamilyId = request.headers.get("x-family-id") || undefined;
  const familyId = headerFamilyId || request.nextUrl.searchParams.get("family_id");
  if (!familyId) return errorResponse(request, "family_id required", "MISSING_FAMILY_ID", 400);

  const db = getDb(familyId);
  const { data, error } = await db
    .from("gallery_albums")
    .select("*")
    .eq("family_id", familyId)
    .order("sort_order", { ascending: true })
    .execute();
  if (error) return errorResponse(request, "Failed to fetch albums", "DB_ERROR", 500);
  return jsonResponse(request, { albums: data || [] });
}

// POST /api/v1/gallery/albums — create album
export async function POST(request: NextRequest) {
  const headerFamilyId = request.headers.get("x-family-id") || undefined;
  const familyId = headerFamilyId || request.nextUrl.searchParams.get("family_id");
  if (!familyId) return errorResponse(request, "family_id required", "MISSING_FAMILY_ID", 400);

  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  const isAdminLevel = auth.userRole === "owner" || auth.userRole === "admin" || auth.userRole === "editor" || auth.profileRole === "admin" || auth.profileRole === "editor";
  if (!isAdminLevel) return errorResponse(request, "Insufficient permissions", "FORBIDDEN", 403);

  try {
    const body = await request.json();
    const name = (body.name || "").toString().trim();
    if (!name) return errorResponse(request, "Album name required", "VALIDATION_ERROR", 400);

    const db = getDb(familyId);
    const { data, error } = await db
      .from("gallery_albums")
      .insert([{
        family_id: familyId,
        name,
        description: (body.description || "").toString(),
        sort_order: Number(body.sort_order) || 0,
      }])
      .select("*")
      .single();
    if (error) return errorResponse(request, "Failed to create album", "DB_ERROR", 500);
    return jsonResponse(request, { album: data }, 201);
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}

// DELETE /api/v1/gallery/albums?id=xxx — delete album (items become ungrouped)
export async function DELETE(request: NextRequest) {
  const headerFamilyId = request.headers.get("x-family-id") || undefined;
  const familyId = headerFamilyId || request.nextUrl.searchParams.get("family_id");
  const id = request.nextUrl.searchParams.get("id");
  if (!familyId || !id) return errorResponse(request, "family_id and id required", "VALIDATION_ERROR", 400);

  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  const isAdminLevel = auth.userRole === "owner" || auth.userRole === "admin" || auth.userRole === "editor" || auth.profileRole === "admin" || auth.profileRole === "editor";
  if (!isAdminLevel) return errorResponse(request, "Insufficient permissions", "FORBIDDEN", 403);

  try {
    const db = getDb(familyId);
    const { error } = await db.from("gallery_albums").delete().eq("id", id).execute();
    if (error) return errorResponse(request, "Failed to delete album", "DB_ERROR", 500);
    return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS") });
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}
