import "server-only";
import { randomBytes } from "node:crypto";
import type { PrismaAdapter } from "@/lib/db/prisma-adapter";
import { deleteWebhook, getBotInfo, setWebhook } from "@/utils/bot/telegram";
import { keyHint, seal, unseal } from "@/utils/encryption";

/** The Telegram bot of one branch. `db` must be confined to the family of the branch. */
export interface BotView {
  connected: boolean;
  username: string | null;
  /** The end of the token, never all of it. */
  hint: string | null;
  chatId: string;
  aiEnabled: boolean;
  prompt: string;
}
export interface BotInput {
  /** Undefined keeps the saved one. */
  token?: string;
  chatId: string;
  aiEnabled: boolean;
  prompt: string;
}
export type BotProblem = "no_token" | "bad_token" | "bad_chat" | "unreachable" | "failed";

async function read(db: PrismaAdapter, branchId: string) {
  const { data, error } = await db
    .from("branch_bots")
    .select("id, bot_token, bot_username, chat_id, webhook_registered, webhook_secret, ai_enabled, ai_system_prompt")
    .eq("branch_id", branchId)
    .eq("platform", "telegram")
    .maybeSingle();
  if (error) throw new Error("The bot cannot be read");
  return data as Record<"id", string> & Record<"bot_token" | "bot_username" | "chat_id" | "webhook_secret" | "ai_system_prompt", string | null> & Record<"webhook_registered" | "ai_enabled", boolean | null> | null;
}

export async function viewBot(db: PrismaAdapter, branchId: string): Promise<BotView> {
  const row = await read(db, branchId);
  const token = unseal(row?.bot_token);
  return {
    connected: Boolean(row?.webhook_registered && token),
    username: row?.bot_username ?? null,
    hint: token ? keyHint(token) : null,
    chatId: row?.chat_id ?? "",
    aiEnabled: Boolean(row?.ai_enabled),
    prompt: row?.ai_system_prompt ?? "",
  };
}

const siteUrl = () => process.env.NEXT_PUBLIC_SITE_URL ?? (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");

/** Saves the bot and tells Telegram where to bring its messages. */
export async function saveBot(db: PrismaAdapter, branchId: string, userId: string, input: BotInput): Promise<BotProblem | null> {
  const before = await read(db, branchId);
  const typed = input.token?.trim();
  const token = typed || unseal(before?.bot_token);
  const chatId = input.chatId.trim();
  if (!token) return "no_token";
  if (typed && !/^\d+:[\w-]{20,}$/.test(typed)) return "bad_token";
  // Telegram names the group by number when it brings a message, so a @name could not be recognised.
  if (chatId && !/^-?\d+$/.test(chatId)) return "bad_chat";

  const secret = randomBytes(32).toString("hex");
  let username: string | undefined;
  try {
    const bot = await getBotInfo(token);
    if (!bot.ok) return "bad_token";
    username = bot.username;
    const { ok } = await setWebhook(token, `${siteUrl()}/api/telegram/webhook/${branchId}`, secret);
    if (!ok) return "unreachable";
  } catch {
    return "unreachable";
  }

  const row = {
    bot_token: seal(token),
    bot_username: username ?? null,
    chat_id: chatId || null,
    webhook_registered: true,
    webhook_secret: secret,
    is_active: true,
    ai_enabled: input.aiEnabled,
    ai_system_prompt: input.prompt.trim().slice(0, 2000) || null,
    created_by: userId,
    updated_at: new Date().toISOString(),
  };
  const table = db.from("branch_bots");
  const { error } = before ? await table.update(row).eq("id", before.id).execute() : await table.insert({ branch_id: branchId, platform: "telegram", ...row }).execute();
  return error ? "failed" : null;
}

/** Forgets the token as well: a bot that is not connected has no use for it. */
export async function disconnectBot(db: PrismaAdapter, branchId: string): Promise<void> {
  const before = await read(db, branchId);
  if (!before) return;
  const token = unseal(before.bot_token);
  if (token) await deleteWebhook(token).catch(() => {});
  const { error } = await db
    .from("branch_bots")
    .update({ bot_token: null, bot_username: null, webhook_registered: false, webhook_secret: null, updated_at: new Date().toISOString() })
    .eq("id", before.id)
    .execute();
  if (error) throw new Error("The bot cannot be disconnected");
}
