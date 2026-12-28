import { publicFetch } from "@/utils/publicFetch";
import { getDb } from "@/lib/db";
import { sendTelegramMessage } from "@/utils/bot/telegram";
import type { TelegramMessage } from "@/utils/bot/telegram";
import { checkRateLimit } from "@/utils/bot/rateLimiter";

interface AIMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export async function getPlatformAIKey(): Promise<{
  apiKey: string;
  model: string;
  baseUrl: string;
} | null> {
  const db = getDb();
  const { data } = await db
    .from("family_settings")
    .select("setting_key, setting_value")
    .in("setting_key", ["platform_ai_api_key", "platform_ai_model", "platform_ai_base_url"])
    .execute();

  const map = Object.fromEntries(
    (data ?? []).map((r: { setting_key: string; setting_value: string | null }) => [
      r.setting_key,
      r.setting_value,
    ]),
  );

  if (!map["platform_ai_api_key"]) return null;
  return {
    apiKey: map["platform_ai_api_key"],
    model: map["platform_ai_model"] ?? "gpt-4o-mini",
    baseUrl: map["platform_ai_base_url"] ?? "https://api.openai.com/v1",
  };
}

async function buildBranchContext(
  branchId: string,
  botSystemPrompt: string | null,
): Promise<string> {
  const { data: branch } = await getDb()
    .from("branches")
    .select("name, description, family_id")
    .eq("id", branchId)
    .single();
  // Only the family the bot belongs to; an empty scope matches nobody.
  const db = getDb(branch?.family_id ? [branch.family_id as string] : []);

  const { count: totalCount } = await db
    .from("persons")
    .select("*", { count: "exact", head: true })
    .execute();

  const { count: livingCount } = await db
    .from("persons")
    .select("*", { count: "exact", head: true })
    .is("death_year", null)
    .execute();

  const { data: ancestors } = await db
    .from("persons")
    .select("full_name, birth_year, death_year, generation")
    .order("generation", { ascending: true })
    .limit(10)
    .execute();

  const ancestorList = (ancestors ?? [])
    .map(
      (p) =>
        `${p.full_name} (sinh ${p.birth_year ?? "?"}, thế hệ ${p.generation ?? "?"})`,
    )
    .join(", ");

  const branchInfo = branch
    ? `Chi/Nhánh: ${branch.name}${branch.description ? ` — ${branch.description}` : ""}`
    : "Dòng họ";

  const customPrompt = botSystemPrompt?.trim()
    ? `\n\nHướng dẫn đặc biệt cho bot này:\n${botSystemPrompt}`
    : "";

  return `Bạn là trợ lý AI của dòng họ được tạo bởi Gia Tộc Số.

${branchInfo}
Tổng thành viên: ${totalCount ?? "?"} người (còn sống: ${livingCount ?? "?"})
Tổ tiên đầu tiên: ${ancestorList || "Chưa có thông tin"}

Bạn có thể giúp người dùng:
- Tìm kiếm thông tin về thành viên trong gia phả
- Trả lời câu hỏi về lịch sử dòng họ
- Nhắc nhở về lịch giỗ, sự kiện
- Tư vấn về truyền thống gia đình Việt Nam

Khi không có thông tin, hãy nói rõ là bạn không có dữ liệu đó.
Trả lời bằng tiếng Việt, ngắn gọn, thân thiện.${customPrompt}`;
}

export async function callAI(
  apiKey: string,
  baseUrl: string,
  model: string,
  messages: AIMessage[],
): Promise<{ content: string; tokensUsed: number }> {
  const cleanBaseUrl = baseUrl.replace(/\/$/, "");
  const endpoint = `${cleanBaseUrl}/chat/completions`;

  // Timeout + retry: fail fast on slow providers, retry transient failures
  // (network, 429, 5xx) up to 2 times with a short backoff.
  const REQUEST_TIMEOUT_MS = 30_000;
  const MAX_ATTEMPTS = 3;
  let lastError: unknown = null;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await publicFetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
          ...(baseUrl.includes("anthropic") ? { "anthropic-version": "2023-06-01" } : {}),
        },
        body: JSON.stringify({
          model,
          messages,
          max_tokens: 500,
          temperature: 0.7,
        }),
        signal: controller.signal,
      });

      if (res.status === 429 || res.status >= 500) {
        // Transient — retry after a short backoff.
        lastError = new Error(`AI API error ${res.status}`);
        await new Promise((resolve) => setTimeout(resolve, 250 * attempt));
        continue;
      }
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`AI API error ${res.status}: ${errText.slice(0, 200)}`);
      }

      const data = (await res.json()) as {
        choices: Array<{ message: { content: string } }>;
        usage?: { total_tokens?: number };
      };

      const content =
        data.choices?.[0]?.message?.content ?? "Xin lỗi, tôi không thể trả lời lúc này.";
      const tokensUsed = data.usage?.total_tokens ?? 0;
      return { content, tokensUsed };
    } catch (err) {
      lastError = err;
      if ((err as Error).name === "AbortError") break; // timeout — no point retrying long hangs
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error("AI request failed after retries");
}

/** Fetch decrypted family AI config from ai_configs table. Returns null if not configured. */
export async function getFamilyAIConfig(
  familyId: string,
): Promise<{ apiKey: string; model: string; baseUrl: string } | null> {
  if (!familyId) return null;
  const db = getDb();
  const { data } = await db
    .from("ai_configs")
    .select("provider, model, base_url, api_key_encrypted, is_active")
    .eq("family_id", familyId)
    .eq("is_active", true)
    .single();

  if (!data || !(data as any).api_key_encrypted) return null;

  const { decrypt } = await import("@/utils/encryption");
  return {
    apiKey: decrypt((data as any).api_key_encrypted),
    model: (data as any).model ?? "gpt-4o-mini",
    baseUrl: (data as any).base_url ?? "https://api.openai.com/v1",
  };
}

function getDefaultBaseUrl(provider: string): string {
  switch (provider) {
    case "anthropic":
      return "https://api.anthropic.com/v1";
    case "openrouter":
      return "https://openrouter.ai/api/v1";
    case "openai":
    default:
      return "https://api.openai.com/v1";
  }
}

export interface BranchBot {
  id: string;
  branch_id: string;
  bot_token: string;
  ai_enabled?: boolean;
  ai_provider?: string;
  ai_model?: string;
  ai_api_key?: string;
  ai_base_url?: string;
  ai_system_prompt?: string;
}

export async function handleAIChat(
  bot: BranchBot,
  chatId: number | string,
  message: TelegramMessage,
): Promise<void> {
  try {
    let apiKey: string;
    let model: string;
    let baseUrl: string;

    if (bot.ai_api_key) {
      apiKey = bot.ai_api_key;
      model = bot.ai_model ?? "gpt-4o-mini";
      baseUrl = bot.ai_base_url ?? getDefaultBaseUrl(bot.ai_provider ?? "openai");
    } else {
      const platformConfig = await getPlatformAIKey();
      if (!platformConfig) {
        await sendTelegramMessage(
          bot.bot_token,
          chatId,
          "⚠️ AI chưa được cấu hình. Admin vui lòng thiết lập API key trong phần cài đặt bot.",
        );
        return;
      }
      apiKey = platformConfig.apiKey;
      model = platformConfig.model;
      baseUrl = platformConfig.baseUrl;
    }

    const isByok = !!bot.ai_api_key;
    const { allowed, reason } = await checkRateLimit(isByok);
    if (!allowed) {
      await sendTelegramMessage(bot.bot_token, chatId, `⚠️ ${reason}`);
      return;
    }

    const db = getDb();
    const { data: history } = await db
      .from("bot_conversations")
      .select("role, content")
      .eq("branch_bot_id", bot.id)
      .eq("telegram_chat_id", String(chatId))
      .order("created_at", { ascending: false })
      .limit(10)
      .execute();

    const recentHistory: AIMessage[] = (history ?? [])
      .reverse()
      .map((h) => ({ role: h.role as "user" | "assistant", content: h.content }));

    const systemContent = await buildBranchContext(
      bot.branch_id,
      bot.ai_system_prompt ?? null,
    );

    const messages: AIMessage[] = [
      { role: "system", content: systemContent },
      ...recentHistory,
      { role: "user", content: message.text ?? "" },
    ];

    const { content: reply, tokensUsed } = await callAI(apiKey, baseUrl, model, messages);

    await sendTelegramMessage(bot.bot_token, chatId, reply);

    await db.from("bot_conversations").insert([
      {
        branch_bot_id: bot.id,
        telegram_chat_id: String(chatId),
        telegram_user_id: String(message.from?.id ?? ""),
        telegram_username: message.from?.username ?? message.from?.first_name ?? "",
        role: "user",
        content: message.text ?? "",
        tokens_used: 0,
      },
      {
        branch_bot_id: bot.id,
        telegram_chat_id: String(chatId),
        role: "assistant",
        content: reply,
        tokens_used: tokensUsed,
      },
    ]).execute();
  } catch (e) {
    console.error("AI chat error:", e);
    try {
      await sendTelegramMessage(
        bot.bot_token,
        chatId,
        "⚠️ Có lỗi xảy ra khi xử lý yêu cầu. Vui lòng thử lại sau.",
      );
    } catch {
      // Ignore
    }
  }
}
