import { NextRequest } from "next/server";
import { verifyAuth, hasFamilyAccess } from "@/utils/api/auth";
import { tenantScope } from "@/utils/api/permissions";
import { getDb } from "@/lib/db";
import { findPosts } from "@/lib/feed/posts";
import { getReader } from "@/lib/feed/reader";
import { getCorsHeaders } from "@/utils/api/cors";

function errorResponse(request: Request, error: string, code: string, status: number) { return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "GET, OPTIONS") }); }
export async function OPTIONS(request: Request) { return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, OPTIONS") }); }

// GET /api/v1/groups/[slug]/media — image grid from the group posts.
export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  try {
    const groupId = (await params).slug;
    const db = getDb(tenantScope(auth));
    const { data: group } = await db.from("groups").select("family_id").eq("id", groupId).maybeSingle();
    if (!group || !hasFamilyAccess(auth, (group as { family_id?: string }).family_id)) {
      return errorResponse(request, "Not a member of this family", "FORBIDDEN", 403);
    }
    const reader = await getReader(auth.userId!, auth.profileRole);
    const { posts } = await findPosts(reader, { familyIds: [(group as { family_id: string }).family_id], groupId, limit: 300 });
    const media = posts.filter(({ image_url }) => image_url).slice(0, 100).map(({ id, image_url, content, created_at }) => ({ id, image_url, content, created_at }));
    return Response.json({ media }, { status: 200, headers: getCorsHeaders(request, "GET, OPTIONS") });
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}
