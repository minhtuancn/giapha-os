import { NextRequest, NextResponse } from "next/server";
import { AssistantError } from "@/lib/assistant/chat";
import { write } from "@/lib/assistant/write";
import { Facts, insightPrompt } from "@/lib/stats/insight";
import { verifyAuth } from "@/utils/api/auth";
import { getCorsHeaders } from "@/utils/api/cors";
import { rateLimitMiddleware } from "@/utils/api/rateLimit";

const LANGUAGES: Record<string, string> = { vi: "tiếng Việt", en: "English", zh: "中文" };
const PER_MINUTE = { maxTokens: 4, refillRate: 0, windowMs: 60_000 };

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "POST, OPTIONS") });
}

/** POST /api/v1/ai/insight — what the numbers of the statistics page say. Only numbers go to the model: no name, date or typed text. */
export async function POST(request: NextRequest) {
  const headers = getCorsHeaders(request, "POST, OPTIONS");
  const fail = (error: string, code: string, status: number) => NextResponse.json({ error, code }, { status, headers });
  const auth = await verifyAuth(request);
  if (!auth.valid) return fail("Unauthorized", "UNAUTHORIZED", 401);
  if (!auth.familyId) return fail("No family context", "NO_FAMILY", 400);
  const body = await request.json().catch(() => null);
  const facts = Facts.safeParse(body?.facts);
  if (!facts.success) return fail("Invalid numbers", "BAD_REQUEST", 400);
  if (!rateLimitMiddleware(`insight:${auth.userId}`, PER_MINUTE).allowed) return fail("Too many questions", "RATE_LIMITED", 429);
  try {
    const { system, user } = insightPrompt(facts.data, LANGUAGES[body.locale] ?? LANGUAGES.vi);
    const text = await write(auth.familyId, auth.userId!, () => [{ role: "system", content: system }, { role: "user", content: user }]);
    return NextResponse.json({ text }, { headers });
  } catch (error) {
    if (error instanceof AssistantError && error.code === "not_configured") return fail("AI is not configured for this family", "AI_NOT_CONFIGURED", 400);
    if (error instanceof AssistantError && error.code === "quota") return fail("No questions left this month", "QUOTA", 429);
    console.error("[insight]", error);
    return fail("The assistant did not answer", "AI_ERROR", 502);
  }
}
