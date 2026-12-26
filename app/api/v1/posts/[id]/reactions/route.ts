import { NextRequest } from "next/server";
import { verifyAuth, hasFamilyAccess } from "@/utils/api/auth";
import { tenantScope } from "@/utils/api/permissions";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "POST, DELETE, OPTIONS") });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "POST, DELETE, OPTIONS") });
}

const ALLOWED = ["like", "love", "laugh", "sad", "prayer"];

// POST /api/v1/posts/[id]/reactions — toggle a reaction ({ type })
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  try {
    const { id } = await params;
    const body = await request.json();
    const type = (body.type || "like").toString();
    if (!ALLOWED.includes(type)) return errorResponse(request, "Invalid reaction type", "VALIDATION_ERROR", 400);
    const db = getDb(tenantScope(auth));
    const { data: post } = await db.from("posts").select("family_id").eq("id", id).maybeSingle();
    if (!post || !hasFamilyAccess(auth, (post as { family_id?: string }).family_id)) {
      return errorResponse(request, "Not a member of this family", "FORBIDDEN", 403);
    }
    // Toggle: same type removes, different type switches.
    const { data: existing } = await db
      .from("post_reactions")
      .select("id, reaction_type")
      .eq("post_id", id)
      .eq("user_id", auth.userId!)
      .maybeSingle();
    if (existing) {
      if ((existing as { reaction_type: string }).reaction_type === type) {
        await db.from("post_reactions").delete().eq("id", (existing as { id: string }).id).execute();
        return Response.json({ reacted: false, type }, { status: 200, headers: getCorsHeaders(request, "POST, DELETE, OPTIONS") });
      }
      await db.from("post_reactions").update({ reaction_type: type }).eq("id", (existing as { id: string }).id).execute();
    } else {
      await db
        .from("post_reactions")
        .insert([{ post_id: id, user_id: auth.userId!, reaction_type: type }])
        .execute();
    }
    // Notify the post author (best-effort, skip self-reaction).
    void (async () => {
      try {
        const { data: authorPost } = await db.from("posts").select("author_id").eq("id", id).maybeSingle();
        const authorId = (authorPost as { author_id?: string } | null)?.author_id;
        if (!authorId || authorId === auth.userId!) return;
        await db.from("notifications").insert([{
          user_id: authorId,
          title: "Phản hồi mới",
          body: "Có người vừa bày tỏ cảm xúc về bài đăng của bạn.",
          type: "reaction",
          link: "/dashboard/feed",
        }]).execute();
      } catch { /* non-fatal */ }
    })();
    return Response.json({ reacted: true, type }, { status: 201, headers: getCorsHeaders(request, "POST, DELETE, OPTIONS") });
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}
