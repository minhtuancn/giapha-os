import { NextRequest } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import { NOTICE_GROUPS, type NoticeGroup } from "@/utils/notices";

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "GET, PATCH, DELETE, OPTIONS") });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, PATCH, DELETE, OPTIONS") });
}

// GET /api/v1/notifications — list the caller in-app notifications
export async function GET(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  try {
    const url = new URL(request.url);
    const limit = Math.min(Math.max(1, parseInt(url.searchParams.get("limit") ?? "30", 10) || 30), 100);
    const unreadOnly = url.searchParams.get("unread") === "true";
    const db = getDb();
    let query = db
      .from("notifications")
      .select("*")
      .eq("user_id", auth.userId!)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (unreadOnly) query = query.eq("is_read", false);
    const group = url.searchParams.get("group");
    if (group && Object.hasOwn(NOTICE_GROUPS, group)) query = query.in("type", [...NOTICE_GROUPS[group as NoticeGroup]]);
    const { data, error } = await query.execute();
    if (error) return errorResponse(request, "Failed to fetch notifications", "DB_ERROR", 500);
    // Unread count for badges.
    const unreadResult = await db
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", auth.userId!)
      .eq("is_read", false)
      .execute();
    const unreadCount = (unreadResult as unknown as { count?: number }).count ?? 0;
    return Response.json({ notifications: data || [], unreadCount }, {
      status: 200,
      headers: getCorsHeaders(request, "GET, PATCH, DELETE, OPTIONS"),
    });
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}

// PATCH /api/v1/notifications — mark one or all as read ({ id } or { all: true })
export async function PATCH(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  try {
    const body = await request.json();
    const db = getDb();
    if (body.all === true) {
      const { error } = await db
        .from("notifications")
        .update({ is_read: true })
        .eq("user_id", auth.userId!)
        .eq("is_read", false)
        .execute();
      if (error) return errorResponse(request, "Failed to update notifications", "DB_ERROR", 500);
      return Response.json({ ok: true }, { status: 200, headers: getCorsHeaders(request, "GET, PATCH, DELETE, OPTIONS") });
    }
    const id = (body.id || "").toString();
    if (!id) return errorResponse(request, "id or all required", "VALIDATION_ERROR", 400);
    const { data: existing } = await db
      .from("notifications")
      .select("user_id")
      .eq("id", id)
      .maybeSingle();
    if (!existing || (existing as { user_id: string }).user_id !== auth.userId!) {
      return errorResponse(request, "Not found", "NOT_FOUND", 404);
    }
    const { error } = await db.from("notifications").update({ is_read: true }).eq("id", id).execute();
    if (error) return errorResponse(request, "Failed to update notification", "DB_ERROR", 500);
    return Response.json({ ok: true }, { status: 200, headers: getCorsHeaders(request, "GET, PATCH, DELETE, OPTIONS") });
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}

// DELETE /api/v1/notifications?read=true — remove those already read
export async function DELETE(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  if (new URL(request.url).searchParams.get("read") !== "true") return errorResponse(request, "read=true required", "VALIDATION_ERROR", 400);
  const { error } = await getDb().from("notifications").delete().eq("user_id", auth.userId!).eq("is_read", true).execute();
  if (error) return errorResponse(request, "Failed to delete notifications", "DB_ERROR", 500);
  return Response.json({ ok: true }, { status: 200, headers: getCorsHeaders(request, "GET, PATCH, DELETE, OPTIONS") });
}
