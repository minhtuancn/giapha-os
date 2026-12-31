import type { NextRequest } from "next/server";
import { z } from "zod";
import { mergePeople } from "@/lib/persons/merge";
import { requireFamilyContext } from "@/utils/api/auth";
import { getCorsHeaders } from "@/utils/api/cors";
import { isFamilyEditor } from "@/utils/api/permissions";
import { rateLimitMiddleware } from "@/utils/api/rateLimit";

const METHODS = "POST, OPTIONS";
const json = (request: Request, data: unknown, status = 200) => Response.json(data, { status, headers: getCorsHeaders(request, METHODS) });
const body = z.object({ keep_id: z.guid(), drop_id: z.guid() });
/** What stands in the way, as the reader is told it. */
const STATUS = { SAME: 400, NOT_FOUND: 404, LINKED: 409, LINE: 409, PARENTS: 409, GRAVES: 409, DB_ERROR: 500 } as const;

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, METHODS) });
}

/** POST: makes two records of one person of the family one; the second is deleted once all it had is the first one's. */
export async function POST(request: NextRequest) {
  const caller = await requireFamilyContext(request);
  if ("error" in caller) return json(request, { error: caller.error.message, code: caller.error.status === 401 ? "UNAUTHORIZED" : "FORBIDDEN" }, caller.error.status);
  const { auth, familyId } = caller;
  if (!isFamilyEditor(auth)) return json(request, { error: "Insufficient permissions", code: "FORBIDDEN" }, 403);
  if (!rateLimitMiddleware(`merge:${auth.userId}`, { maxTokens: 20, refillRate: 0, windowMs: 60_000 }).allowed) return json(request, { error: "Too many requests", code: "RATE_LIMITED" }, 429);
  const given = body.safeParse(await request.json().catch(() => null));
  if (!given.success) return json(request, { error: "keep_id and drop_id must be ids", code: "VALIDATION_ERROR" }, 400);
  try {
    const outcome = await mergePeople(auth, familyId, given.data.keep_id, given.data.drop_id);
    if ("error" in outcome) return json(request, { error: `Cannot merge: ${outcome.error}`, code: outcome.error }, STATUS[outcome.error]);
    return json(request, { person: outcome.person });
  } catch (error) {
    console.error("[persons] merge failed:", error);
    return json(request, { error: "Internal server error", code: "INTERNAL_ERROR" }, 500);
  }
}
