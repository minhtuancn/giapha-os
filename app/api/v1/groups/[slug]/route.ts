import { NextRequest } from "next/server";
import { verifyAuth, hasFamilyAccess } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { findPosts } from "@/lib/feed/posts";
import { getReader } from "@/lib/feed/reader";
import { getCorsHeaders } from "@/utils/api/cors";

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "GET, OPTIONS") });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, OPTIONS") });
}

// GET /api/v1/groups/[slug] — public group info (+ posts when the caller
// is a member of the owning family; non-members only see info if is_public).
export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!slug) return errorResponse(request, "slug required", "VALIDATION_ERROR", 400);
  try {
    const db = getDb();
    const { data: group } = await db
      .from("groups")
      .select("*, member_count:group_members(count)")
      .eq("slug", slug)
      .maybeSingle();
    if (!group) return errorResponse(request, "Group not found", "NOT_FOUND", 404);

    const auth = await verifyAuth(request);
    const isMember = auth.valid && auth.familyId && hasFamilyAccess(auth, (group as { family_id: string }).family_id);

    // Non-members may only see public group info (no posts, no member list).
    const safe: Record<string, unknown> = {
      id: (group as { id: string }).id,
      name: (group as { name: string }).name,
      slug: (group as { slug?: string }).slug,
      description: (group as { description?: string }).description,
      avatar_url: (group as { avatar_url?: string }).avatar_url,
      is_public: (group as { is_public: boolean }).is_public,
      member_count: (group as { member_count?: Array<{ count: number }> }).member_count?.[0]?.count ?? 0,
    };

    if (!isMember) {
      if (!(group as { is_public: boolean }).is_public) {
        return errorResponse(request, "Group not found", "NOT_FOUND", 404);
      }
      return Response.json({ group: safe, posts: [], isMember: false }, {
        status: 200,
        headers: getCorsHeaders(request, "GET, OPTIONS"),
      });
    }

    // Member: include family posts from this group.
    const reader = await getReader(auth.userId!, auth.profileRole);
    const { id: groupId, family_id: familyId } = group as { id: string; family_id: string };
    const { posts } = await findPosts(reader, { familyIds: [familyId], groupId, limit: 50 });
    return Response.json({ group: safe, posts, isMember: true }, {
      status: 200,
      headers: getCorsHeaders(request, "GET, OPTIONS"),
    });
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}
