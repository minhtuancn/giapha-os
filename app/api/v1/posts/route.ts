import { NextRequest } from "next/server";
import { verifyAuth, hasFamilyAccess } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
/**
 * Extract @mentions from post content. Mentions are @full_name tokens
 * (Vietnamese names contain spaces — we capture up to 3 words after @).
 */
function extractMentions(content: string): string[] {
  const matches = content.match(/@([A-Za-zÀ-ỹ][\p{L}\s]{1,40}?)(?=\s|$|[,.;!?])/gu) ?? [];
  return [...new Set(matches.map((m) => m.slice(1).trim()))].filter(Boolean);
}


function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "GET, POST, PATCH, DELETE, OPTIONS") });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, POST, PATCH, DELETE, OPTIONS") });
}

// GET /api/v1/posts?family_id=xxx&group_id=yyy&limit=50 — newsfeed
export async function GET(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  const familyId = request.nextUrl.searchParams.get("family_id") || auth.familyId;
  if (!familyId || !hasFamilyAccess(auth, familyId)) {
    return errorResponse(request, "Not a member of this family", "FORBIDDEN", 403);
  }
  try {
    const url = new URL(request.url);
    const groupId = url.searchParams.get("group_id") || undefined;
    const q = (url.searchParams.get("q") || "").toString().trim();
    const before = url.searchParams.get("before") || undefined;
    const limit = Math.min(parseInt(url.searchParams.get("limit") ?? "50", 10), 100);
    const db = getDb(familyId);
    let query = db
      .from("posts")
      .select("*, image_url, author:profiles(id, full_name, role), group:groups(id, name)")
      .order("created_at", { ascending: false })
      .limit(limit + 1);
    if (groupId) query = query.eq("group_id", groupId);
    if (q) query = query.ilike("content", `%${q}%`);
    if (before) query = query.lt("created_at", before);
    // Moderation: hidden posts stay visible only to family admins.
    const isAdminViewer = auth.profileRole === "admin" || auth.userRole === "owner" || auth.userRole === "admin";
    if (!isAdminViewer) query = query.neq("is_hidden", true);
    const { data: raw, error } = await query.execute();
    if (error) return errorResponse(request, "Failed to fetch posts", "DB_ERROR", 500);
    const posts = (raw || []).slice(0, limit);
    const hasMore = (raw || []).length > limit;
    return Response.json({ posts, hasMore, nextBefore: hasMore ? (posts.at(-1) as { created_at?: string } | undefined)?.created_at ?? null : null }, {
      status: 200,
      headers: getCorsHeaders(request, "GET, POST, PATCH, DELETE, OPTIONS"),
    });
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}

// POST /api/v1/posts — create a post (family member, optional group)
export async function POST(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  try {
    const body = await request.json();
    const familyId = body.family_id || auth.familyId;
    const content = (body.content || "").toString().trim();
    const groupId = body.group_id ? (body.group_id as string).toString() : null;
    if (!familyId || !hasFamilyAccess(auth, familyId)) {
      return errorResponse(request, "Not a member of this family", "FORBIDDEN", 403);
    }
    if (!content) return errorResponse(request, "Content required", "VALIDATION_ERROR", 400);
    if (content.length > 5000) return errorResponse(request, "Content too long (max 5000)", "VALIDATION_ERROR", 400);
    const db = getDb(familyId);
    // If posting to a group, ensure the caller is a member of that group.
    if (groupId) {
      const { data: membership } = await db
        .from("group_members")
        .select("group_id")
        .eq("group_id", groupId)
        .eq("user_id", auth.userId!)
        .maybeSingle();
      if (!membership) {
        return errorResponse(request, "Not a member of this group", "FORBIDDEN", 403);
      }
    }
    const { data, error } = await db
      .from("posts")
      .insert([{ family_id: familyId, group_id: groupId, author_id: auth.userId!, content, image_url: body.image_url ? String(body.image_url) : null, mentions: extractMentions(content) }])
      .select("*")
      .single();
    if (error) return errorResponse(request, "Failed to create post", "DB_ERROR", 500);
    // Notify mentioned members (best-effort, non-fatal).
    const mentions = extractMentions(content);
    if (mentions.length > 0) {
      void (async () => {
        try {
          const { data: persons } = await db
            .from("persons")
            .select("id, full_name")
            .eq("family_id", familyId)
            .in("full_name", mentions)
            .execute();
          for (const person of persons ?? []) {
            const { data: profiles } = await db
              .from("profiles")
              .select("id")
              .eq("linked_person_id", (person as { id: string }).id)
              .execute();
            for (const profile of profiles ?? []) {
              await db.from("notifications").insert([{
                user_id: (profile as { id: string }).id,
                title: "Mention trong bài đăng",
                body: `${auth.userId} đã nhắc đến ${(person as { full_name: string }).full_name}`,
                type: "mention",
                link: "/dashboard/feed",
              }]).execute();
            }
          }
        } catch { /* non-fatal */ }
      })();
    }
    return Response.json({ post: data }, { status: 201, headers: getCorsHeaders(request, "GET, POST, PATCH, DELETE, OPTIONS") });
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}

// PATCH /api/v1/posts?id=xxx — edit own post (or family admin)
export async function PATCH(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return errorResponse(request, "id required", "VALIDATION_ERROR", 400);
  try {
    const body = await request.json();
    const content = (body.content || "").toString().trim();
    if (!content) return errorResponse(request, "Content required", "VALIDATION_ERROR", 400);
    const db = getDb(auth.familyId);
    const { data: post } = await db.from("posts").select("author_id, family_id").eq("id", id).maybeSingle();
    if (!post || !hasFamilyAccess(auth, (post as { family_id?: string }).family_id)) {
      return errorResponse(request, "Not a member of this family", "FORBIDDEN", 403);
    }
    const isAdmin = auth.profileRole === "admin" || auth.userRole === "owner" || auth.userRole === "admin";
    if ((post as { author_id: string }).author_id !== auth.userId! && !isAdmin) {
      return errorResponse(request, "Insufficient permissions", "FORBIDDEN", 403);
    }
    const { data, error } = await db.from("posts").update({ content, mentions: extractMentions(content) }).eq("id", id).select("*").single();
    if (error) return errorResponse(request, "Failed to update post", "DB_ERROR", 500);
    return Response.json({ post: data }, { status: 200, headers: getCorsHeaders(request, "GET, POST, PATCH, DELETE, OPTIONS") });
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}

// DELETE /api/v1/posts?id=xxx — delete own post (or family admin)
export async function DELETE(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return errorResponse(request, "id required", "VALIDATION_ERROR", 400);
  try {
    const db = getDb(auth.familyId);
    const { data: post } = await db.from("posts").select("author_id, family_id").eq("id", id).maybeSingle();
    if (!post || !hasFamilyAccess(auth, (post as { family_id?: string }).family_id)) {
      return errorResponse(request, "Not a member of this family", "FORBIDDEN", 403);
    }
    const isAdmin = auth.profileRole === "admin" || auth.userRole === "owner" || auth.userRole === "admin";
    if ((post as { author_id: string }).author_id !== auth.userId! && !isAdmin) {
      return errorResponse(request, "Insufficient permissions", "FORBIDDEN", 403);
    }
    const { error } = await db.from("posts").delete().eq("id", id).execute();
    if (error) return errorResponse(request, "Failed to delete post", "DB_ERROR", 500);
    return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, POST, PATCH, DELETE, OPTIONS") });
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}
