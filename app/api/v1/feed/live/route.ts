import { NextRequest } from "next/server";
import { feedPulse } from "@/lib/feed/page";
import { getReader } from "@/lib/feed/reader";
import { verifyAuth } from "@/utils/api/auth";
import { getCorsHeaders } from "@/utils/api/cors";

/** The posts a page may ask about at once. */
const MAX_POSTS = 60;

const answer = (request: Request, body: unknown, status = 200) => Response.json(body, { status, headers: getCorsHeaders(request, "GET, OPTIONS") });

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, OPTIONS") });
}

// GET /api/v1/feed/live?since=&family_id=&ids=a,b — whether there is news, and the reactions now
export async function GET(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return answer(request, { error: auth.error ?? "Unauthorized", code: "UNAUTHORIZED" }, 401);
  const params = request.nextUrl.searchParams;
  const since = Date.parse(params.get("since") ?? "");
  if (Number.isNaN(since)) return answer(request, { error: "since required", code: "VALIDATION_ERROR" }, 400);
  const ids = (params.get("ids") ?? "").split(",").filter((id) => /^[0-9a-f-]{36}$/i.test(id)).slice(0, MAX_POSTS);
  try {
    const reader = await getReader(auth.userId!, auth.profileRole);
    return answer(request, await feedPulse(reader, params.get("family_id"), new Date(since).toISOString(), ids));
  } catch (error) {
    console.error("Reading the news of the feed failed:", error);
    return answer(request, { error: "Internal server error", code: "INTERNAL_ERROR" }, 500);
  }
}
