import type { NextRequest } from "next/server";
import { corrections, updateMany } from "@/lib/persons/updateMany";
import { requireFamilyContext } from "@/utils/api/auth";
import { getCorsHeaders } from "@/utils/api/cors";
import { isFamilyEditor } from "@/utils/api/permissions";
import { rateLimitMiddleware } from "@/utils/api/rateLimit";

const METHODS = "POST, OPTIONS";
const json = (request: Request, data: unknown, status = 200) => Response.json(data, { status, headers: getCorsHeaders(request, METHODS) });

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, METHODS) });
}

/** POST: corrects several people of the family at once; each only if it still says what the editor was shown. */
export async function POST(request: NextRequest) {
  const caller = await requireFamilyContext(request);
  if ("error" in caller) return json(request, { error: caller.error.message, code: caller.error.status === 401 ? "UNAUTHORIZED" : "FORBIDDEN" }, caller.error.status);
  const { auth, familyId } = caller;
  if (!isFamilyEditor(auth)) return json(request, { error: "Insufficient permissions", code: "FORBIDDEN" }, 403);
  if (!rateLimitMiddleware(`corrections:${auth.userId}`, { maxTokens: 40, refillRate: 0, windowMs: 60_000 }).allowed) return json(request, { error: "Too many requests", code: "RATE_LIMITED" }, 429);
  const rows = corrections.safeParse(((await request.json().catch(() => null)) as { rows?: unknown } | null)?.rows);
  if (!rows.success) return json(request, { error: "Invalid rows", code: "VALIDATION_ERROR" }, 400);
  try {
    const outcome = await updateMany(auth, familyId, rows.data);
    return "error" in outcome ? json(request, { error: "Unknown branch", code: "VALIDATION_ERROR" }, 400) : json(request, outcome);
  } catch (error) {
    console.error("[persons] corrections failed:", error);
    return json(request, { error: "Internal server error", code: "INTERNAL_ERROR" }, 500);
  }
}
