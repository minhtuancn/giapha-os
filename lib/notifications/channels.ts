import "server-only";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { telegramRequest } from "@/utils/bot/telegram";
import { escapeHtml } from "@/utils/email/resend";
import { keyHint, seal, unseal } from "@/utils/encryption";
import { publicFetch } from "@/utils/publicFetch";

/**
 * The Telegram group and the Zalo webhook of one family. New events and the
 * daily reminders of that family go there, and those of no other.
 */

export type ChannelName = "telegram" | "zalo";
export type ChannelProblem = "bad_token" | "bad_chat" | "bad_address" | "incomplete" | "failed";

export const channelInput = z.object({
  enabled: z.boolean(),
  /** Token of the bot, or address of the webhook. Undefined keeps the saved one, null removes it. */
  secret: z.string().trim().min(1).max(500).nullish(),
  chatId: z.string().trim().max(100).optional(),
});
export type ChannelInput = z.infer<typeof channelInput>;

export interface ChannelsView {
  telegram: { enabled: boolean; hint: string | null; chatId: string };
  zalo: { enabled: boolean; hint: string | null };
}

const COLUMNS = "telegram_enabled, telegram_bot_token, telegram_chat_id, zalo_enabled, zalo_webhook_url";

async function read(familyId: string) {
  const { data, error } = await getDb(familyId).from("notification_settings").select(COLUMNS).maybeSingle();
  if (error) throw new Error(String(error));
  return {
    telegram: { enabled: Boolean(data?.telegram_enabled), secret: unseal(data?.telegram_bot_token), chatId: (data?.telegram_chat_id as string | null) ?? "" },
    zalo: { enabled: Boolean(data?.zalo_enabled), secret: unseal(data?.zalo_webhook_url) },
  };
}

/** For the settings page: of a secret only its end. */
export async function viewChannels(familyId: string): Promise<ChannelsView> {
  const { telegram, zalo } = await read(familyId);
  const hint = (secret: string) => (secret ? keyHint(secret) : null);
  return {
    telegram: { enabled: telegram.enabled, hint: hint(telegram.secret), chatId: telegram.chatId },
    zalo: { enabled: zalo.enabled, hint: hint(zalo.secret) },
  };
}

export async function saveChannel(familyId: string, channel: ChannelName, input: ChannelInput): Promise<ChannelProblem | null> {
  const parsed = channelInput.safeParse(input);
  if (!parsed.success || (channel !== "telegram" && channel !== "zalo")) return "failed";
  const { enabled, secret, chatId } = parsed.data;
  const before = (await read(familyId))[channel];
  const now = secret === undefined ? before.secret : (secret ?? "");

  if (channel === "telegram") {
    if (secret && !/^\d+:[\w-]{20,}$/.test(secret)) return "bad_token";
    // A number, or the @name of a public group.
    if (chatId && !/^(-?\d+|@\w+)$/.test(chatId)) return "bad_chat";
  } else if (secret && !(URL.canParse(secret) && new URL(secret).protocol === "https:")) {
    return "bad_address";
  }
  if (enabled && (!now || (channel === "telegram" && !chatId))) return "incomplete";

  const stored = secret === undefined ? undefined : secret ? seal(secret) : null;
  const { error } = await getDb(familyId)
    .from("notification_settings")
    .upsert(
      {
        family_id: familyId,
        updated_at: new Date().toISOString(),
        [`${channel}_enabled`]: enabled,
        ...(channel === "telegram" && { telegram_chat_id: chatId || null }),
        ...(stored !== undefined && { [channel === "telegram" ? "telegram_bot_token" : "zalo_webhook_url"]: stored }),
      },
      { onConflict: "family_id" },
    )
    .execute();
  return error ? "failed" : null;
}

export interface ChannelDelivery {
  platform: ChannelName;
  ok: boolean;
  error?: string;
}

/** Neither the token nor the address may end up in a log or on a page. */
const why = (error: unknown) => (error instanceof Error && error.name === "TimeoutError" ? "Timeout" : "Connection failed");

async function sendTelegram(secret: string, chatId: string, [title, ...lines]: string[]): Promise<ChannelDelivery> {
  try {
    const text = [`<b>${escapeHtml(title)}</b>`, ...lines.map(escapeHtml)].join("\n").slice(0, 4000);
    const { ok, description } = await telegramRequest(secret, "sendMessage", { chat_id: chatId, text, parse_mode: "HTML" });
    return { platform: "telegram", ok, ...(!ok && { error: description }) };
  } catch (error) {
    return { platform: "telegram", ok: false, error: why(error) };
  }
}

async function sendZalo(secret: string, lines: string[]): Promise<ChannelDelivery> {
  try {
    const response = await publicFetch(secret, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: lines.join("\n") }),
      signal: AbortSignal.timeout(8000),
    });
    return { platform: "zalo", ok: response.ok, ...(!response.ok && { error: `HTTP ${response.status}` }) };
  } catch (error) {
    return { platform: "zalo", ok: false, error: why(error) };
  }
}

/** Tells the groups of this family; the first line is the title. Never throws. */
export async function sendToFamily(familyId: string, lines: string[], skipChats: ReadonlySet<string> = new Set()): Promise<ChannelDelivery[]> {
  try {
    const { telegram, zalo } = await read(familyId);
    return await Promise.all([
      ...(telegram.enabled && telegram.secret && telegram.chatId && !skipChats.has(telegram.chatId) ? [sendTelegram(telegram.secret, telegram.chatId, lines)] : []),
      ...(zalo.enabled && zalo.secret ? [sendZalo(zalo.secret, lines)] : []),
    ]);
  } catch (error) {
    console.error(`[channels] family ${familyId}:`, error);
    return [];
  }
}

export async function testChannel(familyId: string, channel: ChannelName): Promise<{ ok: boolean; error?: string }> {
  const { telegram, zalo } = await read(familyId);
  const lines = ["🔔 Gia Tộc Số", "Kết nối thành công! Sự kiện mới và lời nhắc của dòng họ sẽ được gửi vào đây."];
  if (channel === "telegram" && telegram.secret && telegram.chatId) return sendTelegram(telegram.secret, telegram.chatId, lines);
  if (channel === "zalo" && zalo.secret) return sendZalo(zalo.secret, lines);
  return { ok: false };
}
