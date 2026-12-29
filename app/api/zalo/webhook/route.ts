// Zalo OA webhook signature verification using HMAC-SHA256.
// Set ZALO_OA_SECRET env var (your OA App Secret from Zalo Developer Console).
// If not set, every request is refused.
import { createHmac, timingSafeEqual } from "crypto";
import { after, NextRequest, NextResponse } from "next/server";
import { type Bot, BOT_COLUMNS, botAnswer } from "@/lib/bot/answer";
import { getDb } from "@/lib/db";
import { sendZaloGroupMessage } from "@/utils/bot/zalo";
import { unseal } from "@/utils/encryption";

interface ZaloEvent {
  event_name: string;
  app_id?: string;
  user_id_by_app?: string;
  /** For message events */
  message?: {
    text?: string;
    msg_id?: string;
  };
  sender?: {
    id: string;
  };
  recipient?: {
    id: string;
  };
  timestamp?: number;
}

/** Verify Zalo OA webhook signature (HMAC-SHA256 over raw body). */
async function verifyZaloSignature(req: NextRequest, rawBody: string): Promise<boolean> {
  const secret = process.env.ZALO_OA_SECRET;
  if (!secret) {
    console.error("[Zalo webhook] ZALO_OA_SECRET not configured — rejecting request");
    return false;
  }

  const signature = req.headers.get("x-zalo-signature");
  if (!signature) return false;

  const expected = createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
  // Constant-time comparison to prevent timing attacks
  const sigBuf = Buffer.from(signature, "hex");
  const expBuf = Buffer.from(expected, "hex");
  if (sigBuf.byteLength !== expBuf.byteLength) return false;
  return timingSafeEqual(sigBuf, expBuf);
}

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();

    if (!await verifyZaloSignature(req, rawBody)) {
      console.warn("[Zalo webhook] Invalid signature — request rejected");
      return NextResponse.json({ ok: false, error: "Invalid signature" }, { status: 401 });
    }

    const event = JSON.parse(rawBody) as ZaloEvent;
    const senderId = event.sender?.id;
    const text = event.event_name === "follow" ? "/start" : event.message?.text;
    if (!senderId || !text || !event.recipient?.id) return NextResponse.json({ ok: true });

    // One address serves every account, so the bot is the one of the account written to.
    const { data } = await getDb()
      .from("branch_bots")
      .select(BOT_COLUMNS)
      .eq("platform", "zalo")
      .eq("zalo_oa_id", event.recipient.id)
      .eq("is_active", true)
      .maybeSingle();
    const bot = data as (Bot & { bot_token: string | null }) | null;
    const token = unseal(bot?.bot_token);
    if (!bot || !token) return NextResponse.json({ ok: true });

    after(async () => {
      try {
        const reply = await botAnswer(bot, senderId, text);
        if (reply) await sendZaloGroupMessage(token, senderId, reply);
      } catch (error) {
        console.error("[zalo] no answer:", error instanceof Error ? error.message : error);
      }
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("Zalo webhook error:", e);
    return NextResponse.json({ ok: true }); // Always return 200 to Zalo
  }
}

/** Zalo OA verification endpoint (GET) */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const challenge = searchParams.get("challenge");
  if (challenge) return new Response(challenge, { status: 200 });
  return NextResponse.json({ ok: true });
}
