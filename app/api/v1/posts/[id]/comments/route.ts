import { NextRequest } from "next/server";
import { verifyAuth, hasFamilyAccess } from "@/utils/api/auth";
import { tenantScope } from "@/utils/api/permissions";
import { getDb } from "@/lib/db";
import { withAuthors } from "@/utils/accountNames";
import { getCorsHeaders } from "@/utils/api/cors";

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "GET, POST, OPTIONS") });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, POST, OPTIONS") });
}

// GET /api/v1/posts/[id]/comments — list comments
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  try {
    const { id } = await params;
    const db = getDb(tenantScope(auth));
    const { data: post } = await db.from("posts").select("family_id").eq("id", id).maybeSingle();
    if (!post || !hasFamilyAccess(auth, (post as { family_id?: string }).family_id)) {
      return errorResponse(request, "Not a member of this family", "FORBIDDEN", 403);
    }
    const { data: comments, error } = await db
      .from("post_comments")
      .select("*")
      .eq("post_id", id)
      .order("created_at", { ascending: true })
      .limit(100)
      .execute();
    if (error) return errorResponse(request, "Failed to fetch comments", "DB_ERROR", 500);
    return Response.json({ comments: await withAuthors(comments || []) }, { status: 200, headers: getCorsHeaders(request, "GET, POST, OPTIONS") });
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}

// POST /api/v1/posts/[id]/comments — add a comment
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  try {
    const { id } = await params;
    const body = await request.json();
    const content = (body.content || "").toString().trim();
    if (!content) return errorResponse(request, "Content required", "VALIDATION_ERROR", 400);
    if (content.length > 2000) return errorResponse(request, "Comment too long (max 2000)", "VALIDATION_ERROR", 400);
    const db = getDb(tenantScope(auth));
    const { data: post } = await db.from("posts").select("family_id").eq("id", id).maybeSingle();
    if (!post || !hasFamilyAccess(auth, (post as { family_id?: string }).family_id)) {
      return errorResponse(request, "Not a member of this family", "FORBIDDEN", 403);
    }
    const { data, error } = await db
      .from("post_comments")
      .insert([{ post_id: id, author_id: auth.userId!, content }])
      .select("*")
      .single();
    if (error) return errorResponse(request, "Failed to create comment", "DB_ERROR", 500);
    // Notify the post author (best-effort, skip self-comment).
    void (async () => {
      try {
        const authorId = ((await db.from("posts").select("author_id").eq("id", id).maybeSingle()).data as { author_id?: string } | null)?.author_id;
        if (!authorId || authorId === auth.userId!) return;
        await db.from("notifications").insert([{
          user_id: authorId,
          title: "Bình luận mới",
          body: "Có người vừa bình luận vào bài đăng của bạn.",
          type: "comment",
          link: "/dashboard/feed",
        }]).execute();
      } catch { /* non-fatal */ }
    })();
    return Response.json({ comment: (await withAuthors([data]))[0] }, { status: 201, headers: getCorsHeaders(request, "GET, POST, OPTIONS") });
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}
