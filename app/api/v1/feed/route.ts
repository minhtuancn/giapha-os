import { NextRequest } from "next/server";
import { feedPage } from "@/lib/feed/page";
import { getReader } from "@/lib/feed/reader";
import { verifyAuth } from "@/utils/api/auth";
import { getCorsHeaders } from "@/utils/api/cors";

const answer = (request: Request, body: unknown, status = 200) => Response.json(body, { status, headers: getCorsHeaders(request, "GET, OPTIONS") });

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, OPTIONS") });
}

// GET /api/v1/feed?family_id=&before=&q=&kind=posts&post= — posts and what was done in the caller's families
export async function GET(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return answer(request, { error: auth.error ?? "Unauthorized", code: "UNAUTHORIZED" }, 401);
  const params = request.nextUrl.searchParams;
  const before = params.get("before");
  if (before && Number.isNaN(Date.parse(before))) return answer(request, { error: "Invalid before", code: "VALIDATION_ERROR" }, 400);
  try {
    const reader = await getReader(auth.userId!, auth.profileRole);
    const familyId = params.get("family_id");
    if (familyId && !reader.families.has(familyId)) return answer(request, { error: "Not a member of this family", code: "FORBIDDEN" }, 403);
    const page = await feedPage(reader, {
      familyId,
      before: before && new Date(before).toISOString(),
      search: (params.get("q") ?? "").trim().slice(0, 100),
      postsOnly: params.get("kind") === "posts",
      postId: params.get("post"),
    });
    return answer(request, page);
  } catch (error) {
    console.error("Reading the feed failed:", error);
    return answer(request, { error: "Internal server error", code: "INTERNAL_ERROR" }, 500);
  }
}
