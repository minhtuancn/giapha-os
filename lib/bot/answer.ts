import "server-only";
import { answer, AssistantError, type StoredMessage } from "@/lib/assistant/chat";
import { isLiving, type KnownPerson, peopleNamed, PERSON_COLUMNS } from "@/lib/assistant/family";
import { getDb } from "@/lib/db";
import { computeEvents } from "@/utils/eventHelpers";

/** What the bot of a branch says to a group on Telegram or Zalo, in plain words. */
export interface Bot {
  id: string;
  branch_id: string | null;
  chat_id: string | null;
  ai_enabled: boolean | null;
  ai_system_prompt: string | null;
  created_by: string | null;
}
export const BOT_COLUMNS = "id, branch_id, bot_token, chat_id, webhook_secret, ai_enabled, ai_system_prompt, created_by";

const HELP = `🏡 Gia Phả Bot

/lichgio – Ngày giỗ trong 30 ngày tới
/sukien – Việc họ sắp tới
/giapha <tên> – Tìm người trong gia phả
/hoi <câu hỏi> – Hỏi trợ lý, ví dụ: /hoi Ông An gọi ông Bình là gì?
/help – Xem lại hướng dẫn này`;
const DAYS = 30;
const HISTORY = 10;

/** "/giapha@TenBot An" → ["giapha", "An"]; words without a command are a question. */
export function readCommand(text: string): [command: string, rest: string] {
  const found = /^\/([a-z]+)(?:@\w+)?(?:\s+([\s\S]*))?$/i.exec(text.trim());
  return found ? [found[1].toLowerCase(), found[2]?.trim() ?? ""] : ["hoi", text.trim()];
}

const day = (date: Date) => date.toLocaleDateString("vi-VN", { day: "numeric", month: "numeric", year: "numeric" });
const inDays = (days: number) => (days === 0 ? "hôm nay" : days === 1 ? "ngày mai" : `còn ${days} ngày`);

/**
 * Null when there is nothing to say. Only the group the family's admin entered
 * learns anything: whoever finds the bot can write to it.
 */
export async function botAnswer(bot: Bot, chatId: string, text: string): Promise<string | null> {
  const [command, rest] = readCommand(text);
  if (!bot.branch_id) return null;
  if (bot.chat_id !== chatId) {
    if (!["start", "help", "id"].includes(command)) return null;
    return `Mã của cuộc trò chuyện này là:\n${chatId}\n\nBot chưa được phép trả lời ở đây. Quản trị dòng họ hãy dán mã này vào ô "Mã nhóm" trong phần cài đặt bot của chi.`;
  }
  const { data: branch } = await getDb().from("branches").select("family_id").eq("id", bot.branch_id).maybeSingle();
  const familyId = (branch as { family_id?: string | null } | null)?.family_id;
  if (!familyId) return null;
  const db = getDb(familyId);
  const people = async () => {
    const { data, error } = await db.from("persons").select(PERSON_COLUMNS).execute();
    if (error) throw new Error("The people cannot be read");
    return (data ?? []) as KnownPerson[];
  };

  switch (command) {
    case "start":
    case "help":
      return HELP;
    case "id":
      return `Mã của cuộc trò chuyện này là:\n${chatId}`;
    case "lichgio": {
      // By the lunar calendar, as the rest of the app.
      const due = computeEvents(await people())
        .filter(({ type, daysUntil }) => type === "death_anniversary" && daysUntil >= 0 && daysUntil <= DAYS)
        .sort((a, b) => a.daysUntil - b.daysUntil)
        .slice(0, 20);
      if (!due.length) return `📅 Không có ngày giỗ nào trong ${DAYS} ngày tới.`;
      return [`🕯️ Ngày giỗ trong ${DAYS} ngày tới:`, "", ...due.map((event) => `• ${event.personName}: ${event.eventDateLabel}, dương lịch ${day(event.nextOccurrence)} (${inDays(event.daysUntil)})`)].join("\n");
    }
    case "sukien": {
      const { data } = await db
        .from("family_events")
        .select("title, event_date, location")
        .gte("event_date", new Date().toISOString().slice(0, 10))
        .order("event_date")
        .limit(10)
        .execute();
      const events = (data ?? []) as Array<{ title: string; event_date: string; location: string | null }>;
      if (!events.length) return "📅 Chưa có việc họ nào sắp tới.";
      return ["📋 Việc họ sắp tới:", "", ...events.map((event) => `• ${event.title}: ${day(new Date(event.event_date))}${event.location ? `, tại ${event.location}` : ""}`)].join("\n");
    }
    case "giapha": {
      if (!rest) return "Hãy gõ tên cần tìm, ví dụ: /giapha An";
      const found = peopleNamed(rest, await people());
      if (!found.length) return `🔍 Không có ai tên "${rest.slice(0, 100)}" trong gia phả.`;
      const lines = found.slice(0, 10).map((person) =>
        [
          `• ${person.full_name}`,
          person.generation != null && `đời ${person.generation}`,
          person.birth_year && `sinh ${person.birth_year}`,
          !isLiving(person) && (person.death_year ? `mất ${person.death_year}` : "đã mất"),
        ].filter(Boolean).join(", "),
      );
      return [`🔍 Tìm thấy ${found.length} người:`, "", ...lines, ...(found.length > 10 ? ["Hãy gõ đủ họ tên để tìm chính xác hơn."] : [])].join("\n");
    }
    case "hoi":
      if (!rest) return "Hãy gõ câu hỏi, ví dụ: /hoi Tháng này có ngày giỗ nào?";
      // Without the assistant the bot keeps out of what people say to each other.
      return bot.ai_enabled && bot.created_by ? question(bot, familyId, bot.created_by, chatId, rest.slice(0, 2000)) : text.trim().startsWith("/") ? "Trợ lý chưa được bật cho bot này." : null;
    default:
      return null;
  }
}

async function question(bot: Bot, familyId: string, userId: string, chatId: string, message: string): Promise<string> {
  const db = getDb(familyId);
  const { data } = await db
    .from("bot_conversations")
    .select("role, content")
    .eq("branch_bot_id", bot.id)
    .eq("telegram_chat_id", chatId)
    .order("created_at", { ascending: false })
    .limit(HISTORY)
    .execute();
  // Which model wrote the older answers is not known, so an outside service does not read them.
  const history = ((data ?? []) as Array<Pick<StoredMessage, "role" | "content">>).reverse().map((entry) => ({ ...entry, source: "local" as const, proposals: [] }));
  try {
    const { reply } = await answer({ familyId, userId, canEdit: false, message, history, inGroup: true, extra: bot.ai_system_prompt ?? undefined });
    const now = Date.now();
    await db
      .from("bot_conversations")
      .insert([
        { branch_bot_id: bot.id, telegram_chat_id: chatId, role: "user", content: message, created_at: new Date(now).toISOString() },
        { branch_bot_id: bot.id, telegram_chat_id: chatId, role: "assistant", content: reply, created_at: new Date(now + 1).toISOString() },
      ])
      .execute();
    return reply || "Trợ lý chưa có câu trả lời. Hãy hỏi lại bằng cách khác.";
  } catch (error) {
    if (!(error instanceof AssistantError)) throw error;
    return { not_configured: "Trợ lý chưa được cài đặt.", quota: "Dòng họ đã dùng hết số câu hỏi của tháng này.", unavailable: "Trợ lý đang bận, hãy thử lại sau." }[error.code];
  }
}
