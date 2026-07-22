import { NextRequest, NextResponse } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import { getFamilyAIConfig, callAI } from "@/utils/bot/aiClient";
import { checkRateLimit } from "@/utils/bot/rateLimiter";

interface AIMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: getCorsHeaders(new Request("http://localhost"), "POST, OPTIONS") });
}

export async function OPTIONS() {
  const _unusedFamilyId = undefined; // TODO: add request param
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(new Request("http://localhost"), "POST, OPTIONS") });
}

/** Build per-user context: the viewing member + ancestors + immediate family */
async function buildUserContext(
  familyId: string,
  userId: string,
): Promise<string> {
  const db = getDb(familyId);

  // Find the member record for this user (if linked)
  const { data: myProfile } = await db
    .from("profiles")
    .select("family_id, full_name")
    .eq("id", userId)
    .single();

  // Find persons belonging to this user via person_details or created_by
  const { data: myPersons } = await db
    .from("persons")
    .select("id, full_name, birth_year, death_year, gender, generation")
    .eq("family_id", familyId)
    .eq("created_by", userId)
    .limit(5)
    .execute();

  const rootPersonId = (myPersons ?? [])[0]?.id;

  // Immediate family: parents, siblings, spouse, children
  let familyContext = "Chưa có thông tin thành viên.";
  if (rootPersonId) {
    const { data: rels } = await db
      .from("relationships")
      .select("person_a, person_b, type")
      .or(`person_a.eq.${rootPersonId},person_b.eq.${rootPersonId}`)
      .limit(50)
      .execute();

    const otherIds = (rels ?? []).map((r: any) =>
      r.person_a === rootPersonId ? r.person_b : r.person_a,
    );

    if (otherIds.length > 0) {
      const { data: relatives } = await db
        .from("persons")
        .select("full_name, birth_year, death_year, gender, generation")
        .in("id", otherIds)
        .limit(20)
        .execute();

      familyContext = (relatives ?? [])
        .map(
          (p: any) =>
            `${p.full_name} (sinh ${p.birth_year ?? "?"}, ${p.gender === "male" ? "nam" : p.gender === "female" ? "nữ" : "?"}, thế hệ ${p.generation ?? "?"})`,
        )
        .join("; ");
    }
  }

  // Recent ancestors (top of tree)
  const { data: ancestors } = await db
    .from("persons")
    .select("full_name, birth_year, death_year, generation")
    .eq("family_id", familyId)
    .order("generation", { ascending: true })
    .limit(8)
    .execute();

  const ancestorList = (ancestors ?? [])
    .map(
      (p: any) =>
        `${p.full_name} (sinh ${p.birth_year ?? "?"}, thế hệ ${p.generation ?? "?"})`,
    )
    .join(", ");

  return `Bạn là trợ lý gia phả thông minh của dòng họ.
Thông tin về thành viên đang xem (${myProfile?.full_name ?? "thành viên"}):
- Gia đình trực hệ: ${familyContext}

Tổ tiên đầu tiên của dòng họ:
${ancestorList || "Chưa có thông tin"}

Hãy trả lời câu hỏi của người dùng bằng tiếng Việt, ngắn gọn, dựa trên dữ liệu trên.
Nếu không có thông tin, hãy nói rõ bạn không có dữ liệu đó.`;
}

/** POST /api/v1/ai/chat → Kinship Q&A */
export async function POST(req: NextRequest) {

  const auth = await verifyAuth(req);
  if (!auth.valid) return json({ error: "Unauthorized" }, 401);
  if (!auth.familyId) return json({ error: "No family context" }, 400);
  const familyId = auth.familyId;

  let body: { message?: string; conversation_id?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  if (!body.message || body.message.trim().length === 0) {
    return json({ error: "Message is required" }, 400);
  }

  const config = await getFamilyAIConfig(auth.familyId);
  if (!config) {
    return json({ error: "AI not configured. Admin needs to set up API key." }, 400);
  }

  const { allowed, reason } = await checkRateLimit(false);
  if (!allowed) {
    return json({ error: reason }, 429);
  }

  const db = getDb(familyId);

  const userId = auth.userId ?? "";

  // Load last 10 messages for this user in this family
  const { data: history } = await db
    .from("bot_conversations")
    .select("role, content")
    .eq("family_id", familyId)
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(10)
    .execute();

  const recentHistory: AIMessage[] = (history ?? [])
    .reverse()
    .map((h: any) => ({ role: h.role as "user" | "assistant", content: h.content }));

  const systemContent = await buildUserContext(familyId ?? "", userId);

  const messages: AIMessage[] = [
    { role: "system", content: systemContent },
    ...recentHistory,
    { role: "user", content: body.message },
  ];

  try {
    const { content: reply, tokensUsed } = await callAI(
      config.apiKey,
      config.baseUrl,
      config.model,
      messages,
    );

    // Save conversation
    await db
      .from("bot_conversations")
      .insert([
        {
          family_id: familyId,
          user_id: userId,
          role: "user",
          content: body.message,
          tokens_used: 0,
        },
        {
          family_id: familyId,
          user_id: userId,
          role: "assistant",
          content: reply,
          tokens_used: tokensUsed,
        },
      ])
      .execute();

    return json({ reply, conversation_id: body.conversation_id ?? null });
  } catch (e) {
    console.error("AI chat error:", e);
    return json({ error: "Failed to get AI response. Please try again." }, 500);
  }
}