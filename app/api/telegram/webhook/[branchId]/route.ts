import { timingSafeEqual } from "node:crypto";
import { after, NextRequest, NextResponse } from "next/server";
import { type Bot, BOT_COLUMNS, botAnswer } from "@/lib/bot/answer";
import { getDb } from "@/lib/db";
import { telegramRequest, type TelegramUpdate } from "@/utils/bot/telegram";
import { unseal } from "@/utils/encryption";

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Messages Telegram brings for the bot of a branch. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ branchId: string }> }) {
  try {
    const { branchId } = await params;
    const { data } = await getDb()
      .from("branch_bots")
      .select(BOT_COLUMNS)
      .eq("branch_id", branchId)
      .eq("platform", "telegram")
      .eq("is_active", true)
      .maybeSingle();
    const bot = data as (Bot & { bot_token: string | null; webhook_secret: string | null }) | null;
    const token = unseal(bot?.bot_token);
    // Telegram repeats the secret it was given when the bot was connected; nobody else knows it.
    if (!bot || !token || !bot.webhook_secret || !same(request.headers.get("x-telegram-bot-api-secret-token") ?? "", bot.webhook_secret)) {
      return NextResponse.json({ ok: false }, { status: 403 });
    }

    const { message } = (await request.json()) as TelegramUpdate;
    if (!message?.text) return NextResponse.json({ ok: true });
    const { text, chat, from } = message;
    // A model may take longer than Telegram waits before it brings the message again.
    after(async () => {
      try {
        const reply = await botAnswer(bot, String(chat.id), text, from?.language_code);
        if (reply) await telegramRequest(token, "sendMessage", { chat_id: chat.id, text: reply.slice(0, 4000) });
      } catch (error) {
        console.error("[telegram] no answer:", error instanceof Error ? error.message : error);
      }
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[telegram] webhook:", error);
    return NextResponse.json({ ok: true }); // otherwise Telegram keeps bringing the same message
  }
}
