import { NextRequest } from "next/server";
import { verifyAuth, hasFamilyAccess } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "GET, POST, PATCH, DELETE, OPTIONS") });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, POST, PATCH, DELETE, OPTIONS") });
}

// GET /api/v1/groups/[id]/members — list group members (group members only)
export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  try {
    const id = (await params).slug;
    const db = getDb(auth.familyId);
    const { data: group } = await db.from("groups").select("family_id").eq("id", id).maybeSingle();
    if (!group || !hasFamilyAccess(auth, (group as { family_id?: string }).family_id)) {
      return errorResponse(request, "Not a member of this family", "FORBIDDEN", 403);
    }
    const { data: members, error } = await db
      .from("group_members")
      .select("*, user:profiles(id, role, linked_person_id)")
      .eq("group_id", id)
      .execute();
    if (error) return errorResponse(request, "Failed to fetch members", "DB_ERROR", 500);
    // Resolve real member names via profiles.linked_person_id → persons.full_name.
    const list = members ?? [];
    const personIds = [...new Set(list
      .map((m) => ((m as { user?: { linked_person_id?: string } | null }).user?.linked_person_id))
      .filter(Boolean))] as string[];
    let nameMap = new Map<string, string>();
    if (personIds.length > 0) {
      const { data: persons } = await db
        .from("persons")
        .select("id, full_name")
        .in("id", personIds)
        .execute();
      nameMap = new Map((persons ?? []).map((p: { id: string; full_name: string }) => [p.id, p.full_name]));
    }
    const enriched = list.map((m) => {
      const linked = (m as { user?: { linked_person_id?: string } | null }).user?.linked_person_id;
      return {
        ...m,
        display_name: (linked && nameMap.get(linked)) || null,
        is_me: (m as { user_id?: string }).user_id === auth.userId!,
      };
    });
    return Response.json({ members: enriched }, { status: 200, headers: getCorsHeaders(request, "GET, POST, PATCH, DELETE, OPTIONS") });
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}

// POST /api/v1/groups/[id]/members — join a group (family member)
export async function POST(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  try {
    const id = (await params).slug;
    const db = getDb(auth.familyId);
    const { data: group } = await db.from("groups").select("family_id").eq("id", id).maybeSingle();
    if (!group || !hasFamilyAccess(auth, (group as { family_id?: string }).family_id)) {
      return errorResponse(request, "Not a member of this family", "FORBIDDEN", 403);
    }
    const { data: existing } = await db
      .from("group_members")
      .select("id")
      .eq("group_id", id)
      .eq("user_id", auth.userId!)
      .maybeSingle();
    if (existing) return Response.json({ member: existing }, { status: 200, headers: getCorsHeaders(request, "GET, POST, PATCH, DELETE, OPTIONS") });
    const { data, error } = await db
      .from("group_members")
      .insert([{ group_id: id, user_id: auth.userId!, role: "member" }])
      .select("*")
      .single();
    if (error) return errorResponse(request, "Failed to join group", "DB_ERROR", 500);
    return Response.json({ member: data }, { status: 201, headers: getCorsHeaders(request, "GET, POST, PATCH, DELETE, OPTIONS") });
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}

// PATCH /api/v1/groups/[id]/members — owner/admin changes a member role
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  try {
    const id = (await params).slug; const body = await request.json();
    const userId = (body.user_id || "").toString(); const role = (body.role || "").toString();
    if (!userId || !["admin", "member"].includes(role)) return errorResponse(request, "user_id and valid role required", "VALIDATION_ERROR", 400);
    const db = getDb(auth.familyId);
    const { data: mine } = await db.from("group_members").select("role").eq("group_id", id).eq("user_id", auth.userId!).maybeSingle();
    const myRole = (mine as { role?: string } | null)?.role ?? "";
    if (myRole !== "owner" && myRole !== "admin" && auth.profileRole !== "admin") return errorResponse(request, "Insufficient permissions", "FORBIDDEN", 403);
    const { data: target } = await db.from("group_members").select("role").eq("group_id", id).eq("user_id", userId).maybeSingle();
    if (!target || (target as { role?: string }).role === "owner") return errorResponse(request, "Cannot change owner", "FORBIDDEN", 403);
    const { data, error } = await db.from("group_members").update({ role }).eq("group_id", id).eq("user_id", userId).select("*").single();
    if (error) return errorResponse(request, "Failed to update role", "DB_ERROR", 500);
    return Response.json({ member: data }, { status: 200, headers: getCorsHeaders(request, "GET, POST, PATCH, DELETE, OPTIONS") });
  } catch { return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500); }
}
// DELETE /api/v1/groups/[id]/members — leave group (or owner removes another member)
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  try {
    const id = (await params).slug;
    const userId = request.nextUrl.searchParams.get("user_id") || auth.userId!;
    const db = getDb(auth.familyId);
    const { data: membership } = await db
      .from("group_members")
      .select("role")
      .eq("group_id", id)
      .eq("user_id", auth.userId!)
      .maybeSingle();
    const myRole = (membership as { role?: string } | null)?.role ?? "";
    // Owner can remove anyone; others can only leave themselves.
    if (userId !== auth.userId! && myRole !== "owner" && myRole !== "admin" && auth.profileRole !== "admin") {
      return errorResponse(request, "Insufficient permissions", "FORBIDDEN", 403);
    }
    const { error } = await db
      .from("group_members")
      .delete()
      .eq("group_id", id)
      .eq("user_id", userId)
      .execute();
    if (error) return errorResponse(request, "Failed to remove member", "DB_ERROR", 500);
    return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, POST, PATCH, DELETE, OPTIONS") });
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}
