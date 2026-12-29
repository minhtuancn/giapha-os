import "server-only";
import { getTranslations } from "next-intl/server";
import { type Locale, resolveLocale } from "@/i18n/routing";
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

const DAYS = 30;
const HISTORY = 10;

/** "/giapha@TenBot An" → ["giapha", "An"]; words without a command are a question. */
export function readCommand(text: string): [command: string, rest: string] {
  const found = /^\/([a-z]+)(?:@\w+)?(?:\s+([\s\S]*))?$/i.exec(text.trim());
  return found ? [found[1].toLowerCase(), found[2]?.trim() ?? ""] : ["hoi", text.trim()];
}

type Words = Awaited<ReturnType<typeof getTranslations>>;
const FORMATS: Record<Locale, string> = { vi: "vi-VN", en: "en-GB", zh: "zh-CN" };

/**
 * Null when there is nothing to say. Only the group the family's admin entered
 * learns anything: whoever finds the bot can write to it.
 * `language` is that of the writer's app, such as "en" or "zh-hans".
 */
export async function botAnswer(bot: Bot, chatId: string, text: string, language?: string): Promise<string | null> {
  const [command, rest] = readCommand(text);
  const locale = resolveLocale(language?.toLowerCase().split("-")[0]);
  const t = await getTranslations({ locale, namespace: "botReply" });
  const day = (date: Date) => date.toLocaleDateString(FORMATS[locale], { day: "numeric", month: "numeric", year: "numeric" });
  const inDays = (days: number) => (days === 0 ? t("today") : days === 1 ? t("tomorrow") : t("inDays", { days }));
  if (!bot.branch_id) return null;
  if (bot.chat_id !== chatId) {
    if (!["start", "help", "id"].includes(command)) return null;
    return `${t("chatId")}\n${chatId}\n\n${t("notAllowed")}`;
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
      return ["🏡 Gia Phả Bot", "", `/lichgio – ${t("helpAnniversaries", { days: DAYS })}`, `/sukien – ${t("helpEvents")}`, `/giapha An – ${t("helpFind")}`, `/hoi – ${t("helpAsk")}`, `/id – ${t("helpId")}`, `/help – ${t("helpAgain")}`].join("\n");
    case "id":
      return `${t("chatId")}\n${chatId}`;
    case "lichgio": {
      // By the lunar calendar, as the rest of the app.
      const due = computeEvents(await people())
        .filter(({ type, daysUntil }) => type === "death_anniversary" && daysUntil >= 0 && daysUntil <= DAYS)
        .sort((a, b) => a.daysUntil - b.daysUntil)
        .slice(0, 20);
      if (!due.length) return `📅 ${t("noAnniversaries", { days: DAYS })}`;
      return [`🕯️ ${t("anniversaries", { days: DAYS })}`, "", ...due.map((event) => `• ${event.personName}: ${t("anniversary", { lunar: event.eventDateLabel.split(" ")[0], solar: day(event.nextOccurrence) })} (${inDays(event.daysUntil)})`)].join("\n");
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
      if (!events.length) return `📅 ${t("noEvents")}`;
      return [`📋 ${t("events")}`, "", ...events.map((event) => `• ${event.title}: ${day(new Date(event.event_date))}${event.location ? `, ${event.location}` : ""}`)].join("\n");
    }
    case "giapha": {
      if (!rest) return t("nameNeeded");
      const found = peopleNamed(rest, await people());
      if (!found.length) return `🔍 ${t("nobody", { name: rest.slice(0, 100) })}`;
      const lines = found.slice(0, 10).map((person) =>
        [
          `• ${person.full_name}`,
          person.generation != null && t("generation", { generation: person.generation }),
          person.birth_year && t("born", { year: String(person.birth_year) }),
          !isLiving(person) && (person.death_year ? t("died", { year: String(person.death_year) }) : t("deceased")),
        ].filter(Boolean).join(", "),
      );
      return [`🔍 ${t("found", { count: found.length })}`, "", ...lines, ...(found.length > 10 ? [t("moreFound")] : [])].join("\n");
    }
    case "hoi":
      if (!rest) return t("questionNeeded");
      // Without the assistant the bot keeps out of what people say to each other.
      return bot.ai_enabled && bot.created_by ? question(t, bot, familyId, bot.created_by, chatId, rest.slice(0, 2000)) : text.trim().startsWith("/") ? t("assistantOff") : null;
    default:
      return null;
  }
}

async function question(t: Words, bot: Bot, familyId: string, userId: string, chatId: string, message: string): Promise<string> {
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
    return reply || t("noAnswer");
  } catch (error) {
    if (!(error instanceof AssistantError)) throw error;
    return t({ not_configured: "notConfigured", quota: "quota", unavailable: "busy" }[error.code]);
  }
}
