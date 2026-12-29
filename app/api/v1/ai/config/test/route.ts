import { NextRequest } from "next/server";
import { familyModel } from "@/lib/assistant/own";
import { testModel } from "@/lib/assistant/providers";
import { verifyAuth } from "@/utils/api/auth";
import { getCorsHeaders } from "@/utils/api/cors";
import { isFamilyAdmin } from "@/utils/api/permissions";
import { rateLimitMiddleware } from "@/utils/api/rateLimit";

const METHODS = "POST, OPTIONS";
const PER_MINUTE = { maxTokens: 10, refillRate: 0, windowMs: 60_000 };
const json = (request: Request, data: unknown, status = 200) => Response.json(data, { status, headers: getCorsHeaders(request, METHODS) });

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, METHODS) });
}

/** POST /api/v1/ai/config/test → asks the family's own model one short question. */
export async function POST(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return json(request, { error: "Unauthorized" }, 401);
  if (!isFamilyAdmin(auth) || !auth.familyId) return json(request, { error: "Forbidden: admin only" }, 403);
  if (!rateLimitMiddleware(`ai-test:${auth.familyId}`, PER_MINUTE).allowed) return json(request, { error: "Too many tests" }, 429);

  const model = await familyModel(auth.familyId);
  return json(request, await testModel(model && { source: "own", ...model }));
}
