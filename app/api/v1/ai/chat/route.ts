import type { NextRequest } from "next/server";
import { getTranslations } from "next-intl/server";
import { answer, AssistantError, type StoredMessage, type Telling } from "@/lib/assistant/chat";
import { pictureBytes, splitPicture, withPicture } from "@/lib/assistant/picture";
import { getDb } from "@/lib/db";
import { readLetters, ReaderBusy } from "@/lib/ocr/readStone";
import { getCorsHeaders } from "@/utils/api/cors";
import { isFamilyEditor } from "@/utils/api/permissions";
import { rateLimitMiddleware } from "@/utils/api/rateLimit";
import { requireFamilyContext } from "@/utils/api/auth";

const METHODS = "POST, OPTIONS";
const MAX_MESSAGE = 6000;
const PER_MINUTE = { maxTokens: 15, refillRate: 0, windowMs: 60_000 };
const STATUS = { not_configured: 503, quota: 429, unavailable: 502 } as const;

const json = (request: Request, data: unknown, status = 200) => Response.json(data, { status, headers: getCorsHeaders(request, METHODS) });
const refuse = (request: Request, error: string, code: string, status: number) => json(request, { error, code }, status);

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, METHODS) });
}

/** POST /api/v1/ai/chat → one question to the assistant, in a stored conversation. */
export async function POST(request: NextRequest) {
  const caller = await requireFamilyContext(request);
  if ("error" in caller) return refuse(request, caller.error.message, caller.error.status === 401 ? "UNAUTHORIZED" : "FORBIDDEN", caller.error.status);
  const { familyId, auth } = caller;
  const userId = auth.userId!;

  const body = (await request.json().catch(() => null)) as { message?: unknown; conversation_id?: unknown; viewing?: unknown; picture?: unknown; stream?: unknown } | null;
  const picture = body?.picture === undefined || body.picture === null ? null : pictureBytes(body.picture);
  if (body?.picture && !picture) return refuse(request, "picture must be a JPEG, PNG or WebP data address of at most 6 MB", "VALIDATION_ERROR", 400);
  const typed = typeof body?.message === "string" ? body.message.trim() : "";
  if ((!typed && !picture) || typed.length > MAX_MESSAGE) return refuse(request, "message must have 1 to 6000 characters", "VALIDATION_ERROR", 400);
  if (!rateLimitMiddleware(`assistant:${userId}`, PER_MINUTE).allowed) return refuse(request, "Too many questions", "RATE_LIMITED", 429);

  // What a picture says goes with the question; the picture itself is not kept.
  let message = typed;
  if (picture) {
    let letters: Awaited<ReturnType<typeof readLetters>>;
    try {
      // What the family pays for reads only for those who may edit it, as for stones; others have the program here.
      letters = await readLetters(picture, userId, isFamilyEditor(auth) ? familyId : null, "page");
    } catch (error) {
      if (error instanceof ReaderBusy) return refuse(request, "The reader is busy", "READER_BUSY", 429);
      console.error("[assistant] The picture was not read:", error);
      return refuse(request, "The picture was not read", "PICTURE_UNREAD", 502);
    }
    if (letters === "unreadable") return refuse(request, "The picture cannot be opened", "PICTURE_UNREADABLE", 400);
    if (letters === null) return refuse(request, "Nothing here reads pictures", "NO_READER", 503);
    message = withPicture(typed || (await getTranslations("assistant"))("pictureAsk"), letters);
  }

  const db = getDb(familyId);
  let conversationId = typeof body?.conversation_id === "string" ? body.conversation_id : null;
  let history: StoredMessage[] = [];
  if (conversationId) {
    const { data: found } = await db.from("assistant_conversations").select("id").eq("id", conversationId).eq("user_id", userId).maybeSingle();
    if (!found) return refuse(request, "Conversation not found", "NOT_FOUND", 404);
    const { data } = await db
      .from("assistant_messages")
      .select("role, content, source, proposals")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: false })
      .limit(24)
      .execute();
    history = ((data ?? []) as StoredMessage[]).reverse();
  }

  const canEdit = isFamilyEditor(auth);
  const viewing = typeof body?.viewing === "string" ? body.viewing : null;
  const words = await getTranslations("assistant.command");
  const run = async (told?: Telling) => {
    const result = await answer({ familyId, userId, canEdit, message, history, viewing, words, told });
    if (!conversationId) {
      const { data: created, error } = await db
        .from("assistant_conversations")
        .insert({ family_id: familyId, user_id: userId, title: splitPicture(message).words.replace(/\s+/g, " ").slice(0, 80) })
        .select("id")
        .single();
      if (error || !created) throw new Error("Could not store the conversation");
      conversationId = (created as { id: string }).id;
    } else {
      await db.from("assistant_conversations").update({ updated_at: new Date().toISOString() }).eq("id", conversationId).execute();
    }
    const now = Date.now();
    const { error } = await db
      .from("assistant_messages")
      .insert([
        { conversation_id: conversationId, role: "user", content: message, source: result.source, created_at: new Date(now).toISOString() },
        { conversation_id: conversationId, role: "assistant", content: result.reply, source: result.source, proposals: result.proposals, created_at: new Date(now + 1).toISOString() },
      ])
      .execute();
    if (error) throw new Error("Could not store the messages");
    return { ...result, conversation_id: conversationId, asked: message };
  };
  const failure = (error: unknown) => {
    if (error instanceof AssistantError) return { error: error.message, code: error.code.toUpperCase(), status: STATUS[error.code] };
    console.error("[assistant]", error);
    return { error: "Internal server error", code: "INTERNAL_ERROR", status: 500 };
  };

  if (body?.stream === true) {
    // Lines of JSON: the words as they are written, then the whole answer as without `stream`.
    const encoder = new TextEncoder();
    const lines = new ReadableStream<Uint8Array>({
      async start(controller) {
        const say = (event: object) => controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        try {
          say({ type: "done", ...(await run({ text: (text) => say({ type: "text", text }), reset: () => say({ type: "reset" }) })) });
        } catch (error) {
          say({ type: "error", ...failure(error) });
        }
        controller.close();
      },
    });
    return new Response(lines, {
      headers: {
        ...getCorsHeaders(request, METHODS),
        "Content-Type": "application/x-ndjson; charset=utf-8",
        // Nothing on the way may hold the words back to compress or keep them.
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no",
      },
    });
  }
  try {
    return json(request, await run());
  } catch (error) {
    const { status, ...refused } = failure(error);
    return json(request, refused, status);
  }
}
