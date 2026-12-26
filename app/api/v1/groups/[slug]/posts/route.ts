import { NextRequest } from "next/server";
import { verifyAuth, hasFamilyAccess } from "@/utils/api/auth";
import { tenantScope } from "@/utils/api/permissions";
import { getDb } from "@/lib/db";
import { withAuthors } from "@/utils/accountNames";
import { getCorsHeaders } from "@/utils/api/cors";

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "GET, OPTIONS") });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, OPTIONS") });
}

// GET /api/v1/groups/[slug]/posts — member-only group posts feed
// Note: the slug param carries the GROUP ID (GroupPageClient calls with the id).
export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const groupId = (await params).slug;
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  try {
    const db = getDb(tenantScope(auth));
    const { data: group } = await db.from("groups").select("id, name, family_id").eq("id", groupId).maybeSingle();
    if (!group || !hasFamilyAccess(auth, (group as { family_id?: string }).family_id)) {
      return errorResponse(request, "Not a member of this family", "FORBIDDEN", 403);
    }
    const { data: posts, error } = await db
      .from("posts")
      .select("*")
      .eq("group_id", groupId)
      .order("created_at", { ascending: false })
      .limit(50)
      .execute();
    if (error) return errorResponse(request, "Failed to fetch posts", "DB_ERROR", 500);
    return Response.json({ posts: await withAuthors(posts || []), group_name: (group as { name: string }).name }, {
      status: 200,
      headers: getCorsHeaders(request, "GET, OPTIONS"),
    });
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}
