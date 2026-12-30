import type { NextRequest } from "next/server";
import { getTranslations } from "next-intl/server";
import { answer, AssistantError, type StoredMessage } from "@/lib/assistant/chat";
import { getDb } from "@/lib/db";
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

  const body = (await request.json().catch(() => null)) as { message?: unknown; conversation_id?: unknown; viewing?: unknown } | null;
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  if (!message || message.length > MAX_MESSAGE) return refuse(request, "message must have 1 to 6000 characters", "VALIDATION_ERROR", 400);
  if (!rateLimitMiddleware(`assistant:${userId}`, PER_MINUTE).allowed) return refuse(request, "Too many questions", "RATE_LIMITED", 429);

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

  try {
    const result = await answer({ familyId, userId, canEdit: isFamilyEditor(auth), message, history, viewing: typeof body?.viewing === "string" ? body.viewing : null, words: await getTranslations("assistant.command") });
    if (!conversationId) {
      const { data: created, error } = await db
        .from("assistant_conversations")
        .insert({ family_id: familyId, user_id: userId, title: message.replace(/\s+/g, " ").slice(0, 80) })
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
    return json(request, { ...result, conversation_id: conversationId });
  } catch (error) {
    if (error instanceof AssistantError) return refuse(request, error.message, error.code.toUpperCase(), STATUS[error.code]);
    console.error("[assistant]", error);
    return refuse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}
