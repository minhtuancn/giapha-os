import { NextRequest } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { tenantScope } from "@/utils/api/permissions";
import { getDb } from "@/lib/db";
import { PINNED } from "@/lib/feed/page";
import { findPost } from "@/lib/feed/posts";
import { getReader } from "@/lib/feed/reader";
import { getCorsHeaders } from "@/utils/api/cors";

function errorResponse(request: Request, error: string, code: string, status: number) { return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "PATCH, OPTIONS") }); }
export async function OPTIONS(request: Request) { return new Response(null, { status: 204, headers: getCorsHeaders(request, "PATCH, OPTIONS") }); }

// PATCH /api/v1/posts/[id]/moderate — a family admin hides a post ({ hidden }) or keeps it at the top ({ pinned }).
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  try {
    const { id } = await params; const body = await request.json();
    const db = getDb(tenantScope(auth));
    const post = await findPost(await getReader(auth.userId!, auth.profileRole), id);
    if (!post) return errorResponse(request, "Not a member of this family", "FORBIDDEN", 403);
    if (!post.can_moderate) return errorResponse(request, "Insufficient permissions", "FORBIDDEN", 403);
    const change: Record<string, unknown> = {};
    if (typeof body.hidden === "boolean") change.is_hidden = body.hidden;
    if (typeof body.pinned === "boolean") change.pinned_at = body.pinned ? new Date().toISOString() : null;
    if (Object.keys(change).length === 0) return errorResponse(request, "Nothing to change", "VALIDATION_ERROR", 400);
    const { data, error } = await db.from("posts").update(change).eq("id", id).select("*").single();
    if (error) return errorResponse(request, "Failed to moderate post", "DB_ERROR", 500);
    if (change.pinned_at) {
      // The one pinned longest makes room.
      const { data: pinned } = await db.from("posts").select("id").eq("family_id", post.family_id).gt("pinned_at", "1970-01-01T00:00:00.000Z").order("pinned_at", { ascending: false }).execute();
      const over = ((pinned ?? []) as Array<{ id: string }>).slice(PINNED).map(({ id: one }) => one);
      if (over.length) await db.from("posts").update({ pinned_at: null }).in("id", over).execute();
    }
    return Response.json({ post: data }, { status: 200, headers: getCorsHeaders(request, "PATCH, OPTIONS") });
  } catch { return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500); }
}
