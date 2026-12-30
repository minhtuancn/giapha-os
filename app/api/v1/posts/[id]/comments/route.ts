import { NextRequest } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { tenantScope } from "@/utils/api/permissions";
import { getDb } from "@/lib/db";
import { notifyAbout } from "@/lib/feed/notify";
import { findPost } from "@/lib/feed/posts";
import { getReader } from "@/lib/feed/reader";
import { withAuthors } from "@/utils/accountNames";
import { getCorsHeaders } from "@/utils/api/cors";

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS") });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS") });
}

interface Comment {
  id: string;
  author_id: string;
  content: string;
  created_at: string;
}

// GET /api/v1/posts/[id]/comments — the latest comments, oldest first
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  try {
    const { id } = await params;
    const db = getDb(tenantScope(auth));
    const post = await findPost(await getReader(auth.userId!, auth.profileRole), id);
    if (!post) return errorResponse(request, "Not a member of this family", "FORBIDDEN", 403);
    const { data: comments, error } = await db
      .from("post_comments")
      .select("*")
      .eq("post_id", id)
      .order("created_at", { ascending: false })
      .limit(200)
      .execute();
    if (error) return errorResponse(request, "Failed to fetch comments", "DB_ERROR", 500);
    return Response.json({ comments: (await withAuthors((comments || []).reverse() as Comment[])).map((comment) => ({ ...comment, can_delete: post.can_moderate || comment.author_id === auth.userId })) }, { status: 200, headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS") });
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
    const post = await findPost(await getReader(auth.userId!, auth.profileRole), id);
    if (!post) return errorResponse(request, "Not a member of this family", "FORBIDDEN", 403);
    const { data, error } = await db
      .from("post_comments")
      .insert([{ post_id: id, author_id: auth.userId!, content }])
      .select("*")
      .single();
    if (error) return errorResponse(request, "Failed to create comment", "DB_ERROR", 500);
    void (async () => {
      const { data: others } = await db.from("post_comments").select("author_id").eq("post_id", id).limit(200).execute();
      // Those who left the family or the group since are not told.
      const { data: members } = await db.from(post.group_id ? "group_members" : "family_members").select("user_id").eq(post.group_id ? "group_id" : "family_id", post.group_id ?? post.family_id).execute();
      const present = new Set(((members ?? []) as Array<{ user_id: string }>).map(({ user_id }) => user_id));
      const talking = ((others ?? []) as Array<{ author_id: string }>).map(({ author_id }) => author_id);
      await notifyAbout("comment", post, auth.userId!, [post.author.id, ...talking].filter((user) => present.has(user)));
    })().catch(() => undefined);
    return Response.json({ comment: { ...(await withAuthors([data as Comment]))[0], can_delete: true } }, { status: 201, headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS") });
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}

// DELETE /api/v1/posts/[id]/comments?comment=xxx — take back a comment (its author or a family admin)
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  try {
    const { id } = await params;
    const commentId = request.nextUrl.searchParams.get("comment");
    if (!commentId) return errorResponse(request, "comment required", "VALIDATION_ERROR", 400);
    const post = await findPost(await getReader(auth.userId!, auth.profileRole), id);
    const db = getDb(tenantScope(auth));
    const { data: comment } = post ? await db.from("post_comments").select("author_id").eq("id", commentId).eq("post_id", id).maybeSingle() : { data: null };
    if (!post || !comment || !(post.can_moderate || (comment as { author_id: string }).author_id === auth.userId)) {
      return errorResponse(request, "Insufficient permissions", "FORBIDDEN", 403);
    }
    const { error } = await db.from("post_comments").delete().eq("id", commentId).execute();
    if (error) return errorResponse(request, "Failed to delete comment", "DB_ERROR", 500);
    return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, POST, DELETE, OPTIONS") });
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}
