import { NextRequest } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { tenantScope } from "@/utils/api/permissions";
import { getDb } from "@/lib/db";
import { notifyAbout } from "@/lib/feed/notify";
import { findPost, pulseOf } from "@/lib/feed/posts";
import { getReader } from "@/lib/feed/reader";
import { REACTIONS } from "@/lib/feed/types";
import { getCorsHeaders } from "@/utils/api/cors";

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "POST, DELETE, OPTIONS") });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "POST, DELETE, OPTIONS") });
}

const ALLOWED: readonly string[] = REACTIONS;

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
    const reader = await getReader(auth.userId!, auth.profileRole);
    const post = await findPost(reader, id);
    if (!post) return errorResponse(request, "Not a member of this family", "FORBIDDEN", 403);
    const now = async () => (await pulseOf(reader, [id])).get(id);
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
        return Response.json({ reacted: false, type, ...(await now()) }, { status: 200, headers: getCorsHeaders(request, "POST, DELETE, OPTIONS") });
      }
      await db.from("post_reactions").update({ reaction_type: type }).eq("id", (existing as { id: string }).id).execute();
    } else {
      await db
        .from("post_reactions")
        .insert([{ post_id: id, user_id: auth.userId!, reaction_type: type }])
        .execute();
      // Only the first time: changing one's mind is no news.
      void notifyAbout("reaction", post, auth.userId!, [post.author.id]);
    }
    return Response.json({ reacted: true, type, ...(await now()) }, { status: 201, headers: getCorsHeaders(request, "POST, DELETE, OPTIONS") });
  } catch {
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}
