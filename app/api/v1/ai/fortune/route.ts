import { NextRequest, NextResponse } from "next/server";
import { AssistantError } from "@/lib/assistant/chat";
import { write } from "@/lib/assistant/write";
import { luanGiai, Question } from "@/lib/tuvi/luanGiai";
import { verifyAuth } from "@/utils/api/auth";
import { getCorsHeaders } from "@/utils/api/cors";

const LANGUAGES: Record<string, string> = { vi: "tiếng Việt", en: "English", zh: "中文" };

/** POST /api/v1/ai/fortune — comments on what was reckoned from an age, a day or a direction. Nothing is saved, and the model learns neither name nor date of birth. */
export async function POST(request: NextRequest) {
  const headers = getCorsHeaders(request, "POST, OPTIONS");
  const fail = (error: string, code: string, status: number) => NextResponse.json({ error, code }, { status, headers });
  const auth = await verifyAuth(request);
  if (!auth.valid) return fail("Unauthorized", "UNAUTHORIZED", 401);
  if (!auth.familyId) return fail("No family context", "NO_FAMILY", 400);
  const body = await request.json().catch(() => null);
  const question = Question.safeParse(body?.question);
  if (!question.success) return fail("Invalid question", "BAD_REQUEST", 400);
  try {
    const { system, user } = luanGiai(question.data, LANGUAGES[body.locale] ?? LANGUAGES.vi);
    const text = await write(auth.familyId, auth.userId!, () => [{ role: "system", content: system }, { role: "user", content: user }]);
    return NextResponse.json({ text }, { headers });
  } catch (error) {
    if (error instanceof AssistantError && error.code === "not_configured") return fail("AI is not configured for this family", "AI_NOT_CONFIGURED", 400);
    if (error instanceof AssistantError && error.code === "quota") return fail("No questions left this month", "QUOTA", 429);
    console.error("[fortune]", error);
    return fail("The assistant did not answer", "AI_ERROR", 502);
  }
}
