import { getDb } from "@/lib/db";
import { getFamilyAIConfig, getPlatformAIKey } from "@/utils/bot/aiClient";
import { publicFetch } from "@/utils/publicFetch";

/**
 * Whose model answers: the family's own key, the model on the operator's
 * machine, or the outside service the operator chose for everybody.
 */
export type Source = "own" | "local" | "platform";

export interface Provider {
  source: Source;
  baseUrl: string;
  apiKey: string;
  model: string;
}

export interface ToolCall {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
}
export interface ChatTurn {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
}

const TIMEOUT_MS = 90_000;
const MAX_TOKENS = 1500;

/** In the order they are tried. A family that entered its own key wants that one used. */
export async function providersFor(familyId: string): Promise<Provider[]> {
  const found: Provider[] = [];
  const own = await getFamilyAIConfig(familyId);
  if (own) found.push({ source: "own", ...own });
  const { LOCAL_AI_URL, LOCAL_AI_KEY, LOCAL_AI_MODEL } = process.env;
  if (LOCAL_AI_URL) found.push({ source: "local", baseUrl: LOCAL_AI_URL, apiKey: LOCAL_AI_KEY ?? "", model: LOCAL_AI_MODEL || "default" });
  const platform = await getPlatformAIKey();
  if (platform) found.push({ source: "platform", ...platform });
  return found;
}

/** One answer of the model: words, or tools it wants to use. */
export async function complete(provider: Provider, messages: ChatTurn[], tools: unknown[]): Promise<{ turn: ChatTurn; tokens: number }> {
  // The address of the local model comes from the server's settings, the others were typed in.
  const send = provider.source === "local" ? fetch : publicFetch;
  const response = await send(`${provider.baseUrl.replace(/\/+$/, "")}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${provider.apiKey}`,
      ...(provider.baseUrl.includes("anthropic") && { "anthropic-version": "2023-06-01" }),
    },
    body: JSON.stringify({ model: provider.model, messages, max_tokens: MAX_TOKENS, temperature: 0.2, ...(tools.length > 0 && { tools }) }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Model answered ${response.status}`);
  const data = (await response.json()) as { choices?: Array<{ message?: ChatTurn }>; usage?: { total_tokens?: number } };
  const message = data.choices?.[0]?.message;
  if (!message) throw new Error("Model gave no answer");
  return {
    turn: { role: "assistant", content: message.content ?? null, ...(message.tool_calls?.length && { tool_calls: message.tool_calls }) },
    tokens: data.usage?.total_tokens ?? 0,
  };
}

export async function recordUse(userId: string, familyId: string, provider: Provider, tokens: number): Promise<void> {
  await getDb()
    .from("ai_usage_events")
    .insert({
      user_id: userId,
      family_id: familyId,
      model: provider.model,
      tokens_used: tokens,
      request_type: provider.source === "own" ? "assistant_own" : "assistant",
    })
    .execute();
}
