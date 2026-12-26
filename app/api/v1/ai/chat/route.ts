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
    .select("linked_person_id")
    .eq("id", userId)
    .single();

  const rootPersonId = myProfile?.linked_person_id as string | undefined;
  const { data: me } = rootPersonId
    ? await db.from("persons").select("full_name").eq("id", rootPersonId).maybeSingle()
    : { data: null };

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
Thông tin về thành viên đang xem (${me?.full_name ?? "thành viên"}):
- Gia đình trực hệ: ${familyContext}

Tổ tiên đầu tiên của dòng họ:
${ancestorList || "Chưa có thông tin"}

Hãy trả lời câu hỏi của người dùng bằng tiếng Việt, ngắn gọn, dựa trên dữ liệu trên.
Nếu không có thông tin, hãy nói rõ bạn không có dữ liệu đó.`;
}

/** The last turns of the open chat window; conversations are not stored. */
function recentHistory(history: unknown): AIMessage[] {
  if (!Array.isArray(history)) return [];
  return history
    .filter(
      (item): item is AIMessage =>
        (item?.role === "user" || item?.role === "assistant") && typeof item.content === "string",
    )
    .slice(-10)
    .map(({ role, content }) => ({ role, content: content.slice(0, 4000) }));
}

/** POST /api/v1/ai/chat → Kinship Q&A */
export async function POST(req: NextRequest) {

  const auth = await verifyAuth(req);
  if (!auth.valid) return json({ error: "Unauthorized" }, 401);
  if (!auth.familyId) return json({ error: "No family context" }, 400);
  const familyId = auth.familyId;

  let body: { message?: string; conversation_id?: string; history?: unknown };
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

  const userId = auth.userId ?? "";

  const systemContent = await buildUserContext(familyId ?? "", userId);

  const messages: AIMessage[] = [
    { role: "system", content: systemContent },
    ...recentHistory(body.history),
    { role: "user", content: body.message },
  ];

  try {
    const { content: reply } = await callAI(
      config.apiKey,
      config.baseUrl,
      config.model,
      messages,
    );

    return json({ reply, conversation_id: body.conversation_id ?? null });
  } catch (e) {
    console.error("AI chat error:", e);
    return json({ error: "Failed to get AI response. Please try again." }, 500);
  }
}