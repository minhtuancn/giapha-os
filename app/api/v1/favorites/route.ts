import { NextRequest } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS") });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS") });
}

// GET /api/v1/favorites — list the caller favorites
export async function GET(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  try {
    const db = getDb();
    const { data, error } = await db
      .from("user_favorites")
      .select("*")
      .eq("user_id", auth.userId!)
      .order("sort_order", { ascending: true })
      .execute();
    if (error) return errorResponse(request, "Failed to fetch favorites", "DB_ERROR", 500);
    return Response.json({ favorites: data || [] }, { status: 200, headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS") });
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}

// POST /api/v1/favorites — add or update a favorite
export async function POST(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  try {
    const body = await request.json();
    const entityType = (body.entity_type || "").toString().trim();
    const entityId = body.entity_id ? (body.entity_id as string).toString() : null;
    const label = (body.label || "").toString().trim();
    const href = (body.href || "").toString().trim();
    const icon = body.icon ? (body.icon as string).toString() : null;
    if (!entityType || !label || !href) {
      return errorResponse(request, "entity_type, label and href are required", "VALIDATION_ERROR", 400);
    }
    const db = getDb();
    // Upsert: one favorite per (user, type, entity).
    const { data: existing } = await db
      .from("user_favorites")
      .select("id")
      .eq("user_id", auth.userId!)
      .eq("entity_type", entityType)
      .eq("entity_id", entityId ?? "")
      .maybeSingle();
    if (existing) {
      const { data, error } = await db
        .from("user_favorites")
        .update({ label, href, icon })
        .eq("id", (existing as { id: string }).id)
        .select("*")
        .single();
      if (error) return errorResponse(request, "Failed to update favorite", "DB_ERROR", 500);
      return Response.json({ favorite: data }, { status: 200, headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS") });
    }
    const { data, error } = await db
      .from("user_favorites")
      .insert([{
        user_id: auth.userId!,
        entity_type: entityType,
        entity_id: entityId,
        label,
        href,
        icon,
      }])
      .select("*")
      .single();
    if (error) return errorResponse(request, "Failed to create favorite", "DB_ERROR", 500);
    return Response.json({ favorite: data }, { status: 201, headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS") });
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}

// DELETE /api/v1/favorites?id=xxx — remove a favorite
export async function DELETE(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return errorResponse(request, "id required", "VALIDATION_ERROR", 400);
  try {
    const db = getDb();
    const { data: existing } = await db
      .from("user_favorites")
      .select("user_id")
      .eq("id", id)
      .maybeSingle();
    if (!existing || (existing as { user_id: string }).user_id !== auth.userId!) {
      return errorResponse(request, "Not found", "NOT_FOUND", 404);
    }
    const { error } = await db.from("user_favorites").delete().eq("id", id).execute();
    if (error) return errorResponse(request, "Failed to delete favorite", "DB_ERROR", 500);
    return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS") });
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}
