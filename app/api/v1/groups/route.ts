import { NextRequest } from "next/server";
import { verifyAuth, hasFamilyAccess } from "@/utils/api/auth";
import { tenantScope, isPlatformAdmin } from "@/utils/api/permissions";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "GET, POST, PATCH, DELETE, OPTIONS") });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, POST, PATCH, DELETE, OPTIONS") });
}

// GET /api/v1/groups?family_id=xxx — list groups of a family (caller must be a member)
export async function GET(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  const familyId = request.nextUrl.searchParams.get("family_id") || auth.familyId;
  if (!familyId || !hasFamilyAccess(auth, familyId)) {
    return errorResponse(request, "Not a member of this family", "FORBIDDEN", 403);
  }
  try {
    const db = getDb(tenantScope(auth));
    const { data: groups, error } = await db
      .from("groups")
      .select("*, member_count:group_members(count)")
      .order("created_at", { ascending: false })
      .execute();
    if (error) return errorResponse(request, "Failed to fetch groups", "DB_ERROR", 500);
    return Response.json({ groups: (groups || []).map((group) => ({ ...group, member_count: group.member_count?.[0]?.count ?? 0 }))  }, { status: 200, headers: getCorsHeaders(request, "GET, POST, PATCH, DELETE, OPTIONS") });
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}

// POST /api/v1/groups — create a group (family member)
export async function POST(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  const familyId = (await request.json().catch(() => null)) as { family_id?: string } | null;
  const targetFamily = familyId?.family_id || auth.familyId;
  if (!targetFamily || !hasFamilyAccess(auth, targetFamily)) {
    return errorResponse(request, "Not a member of this family", "FORBIDDEN", 403);
  }
  try {
    const body = await request.json();
    const name = (body.name || "").toString().trim();
    const description = (body.description || "").toString().trim() || null;
    const isPublic = body.is_public === true;
    if (!name) return errorResponse(request, "Name required", "VALIDATION_ERROR", 400);
    if (name.length > 80) return errorResponse(request, "Name too long", "VALIDATION_ERROR", 400);
    const baseSlug = name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "nhom";
    const db = getDb(targetFamily);
    const { data, error } = await db
      .from("groups")
      .insert([{ family_id: targetFamily, name, slug: baseSlug, description, is_public: isPublic, created_by: auth.userId! }])
      .select("*")
      .single();
    if (error) return errorResponse(request, "Failed to create group", "DB_ERROR", 500);
    // Creator becomes owner.
    await db
      .from("group_members")
      .insert([{ group_id: (data as { id: string }).id, user_id: auth.userId!, role: "owner" }])
      .execute();
    return Response.json({ group: data }, { status: 201, headers: getCorsHeaders(request, "GET, POST, PATCH, DELETE, OPTIONS") });
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}

// PATCH /api/v1/groups?id=xxx — update group (owner/admin)
export async function PATCH(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return errorResponse(request, "id required", "VALIDATION_ERROR", 400);
  try {
    const db = getDb(tenantScope(auth));
    const { data: group } = await db.from("groups").select("family_id").eq("id", id).maybeSingle();
    if (!group || !hasFamilyAccess(auth, (group as { family_id?: string }).family_id)) {
      return errorResponse(request, "Not a member of this family", "FORBIDDEN", 403);
    }
    // Owner/admin of the group may edit.
    const { data: membership } = await db
      .from("group_members")
      .select("role")
      .eq("group_id", id)
      .eq("user_id", auth.userId!)
      .maybeSingle();
    const role = (membership as { role?: string } | null)?.role ?? "member";
    if (role !== "owner" && role !== "admin" && !isPlatformAdmin(auth)) {
      return errorResponse(request, "Insufficient permissions", "FORBIDDEN", 403);
    }
    const body = await request.json();
    const updates: Record<string, unknown> = {};
    if (typeof body.name === "string" && body.name.trim()) updates.name = body.name.trim();
    if (typeof body.description === "string") updates.description = body.description.trim() || null;
    if (typeof body.is_public === "boolean") updates.is_public = body.is_public;
    if (Object.keys(updates).length === 0) return errorResponse(request, "No valid fields", "VALIDATION_ERROR", 400);
    const { data, error } = await db.from("groups").update(updates).eq("id", id).select("*").single();
    if (error) return errorResponse(request, "Failed to update group", "DB_ERROR", 500);
    return Response.json({ group: data }, { status: 200, headers: getCorsHeaders(request, "GET, POST, PATCH, DELETE, OPTIONS") });
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}

// DELETE /api/v1/groups?id=xxx — delete group (owner only)
export async function DELETE(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return errorResponse(request, "id required", "VALIDATION_ERROR", 400);
  try {
    const db = getDb(tenantScope(auth));
    const { data: membership } = await db
      .from("group_members")
      .select("role")
      .eq("group_id", id)
      .eq("user_id", auth.userId!)
      .maybeSingle();
    const role = (membership as { role?: string } | null)?.role ?? "member";
    if (role !== "owner" && !isPlatformAdmin(auth)) {
      return errorResponse(request, "Insufficient permissions", "FORBIDDEN", 403);
    }
    const { error } = await db.from("groups").delete().eq("id", id).execute();
    if (error) return errorResponse(request, "Failed to delete group", "DB_ERROR", 500);
    return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, POST, PATCH, DELETE, OPTIONS") });
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}
