import { NextRequest } from "next/server";
import { verifyAuth, hasFamilyAccess } from "@/utils/api/auth";
import { isFamilyAdmin, tenantScope } from "@/utils/api/permissions";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";

function errorResponse(request: Request, error: string, code: string, status: number) { return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "PATCH, OPTIONS") }); }
export async function OPTIONS(request: Request) { return new Response(null, { status: 204, headers: getCorsHeaders(request, "PATCH, OPTIONS") }); }

// PATCH /api/v1/posts/[id]/moderate — family admin hides/unhides a post.
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  try {
    const { id } = await params; const body = await request.json();
    const db = getDb(tenantScope(auth));
    const { data: post } = await db.from("posts").select("family_id").eq("id", id).maybeSingle();
    if (!post || !hasFamilyAccess(auth, (post as { family_id?: string }).family_id)) return errorResponse(request, "Not a member of this family", "FORBIDDEN", 403);
    const isAdmin = isFamilyAdmin(auth);
    if (!isAdmin) return errorResponse(request, "Insufficient permissions", "FORBIDDEN", 403);
    const hidden = body.hidden === true;
    const { data, error } = await db.from("posts").update({ is_hidden: hidden }).eq("id", id).select("*").single();
    if (error) return errorResponse(request, "Failed to moderate post", "DB_ERROR", 500);
    return Response.json({ post: data }, { status: 200, headers: getCorsHeaders(request, "PATCH, OPTIONS") });
  } catch { return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500); }
}
