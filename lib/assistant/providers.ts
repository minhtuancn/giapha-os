import { getDb } from "@/lib/db";
import { publicFetch, wasRefused } from "@/utils/publicFetch";
import { familyModel } from "./own";
import { getModel, modelsOn, operatorAddresses } from "./platform";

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

/** A question about a picture, which only some models can see. */
export interface PictureTurn {
  role: "user";
  content: Array<{ type: "text"; text: string } | { type: "image_url"; image_url: { url: string } }>;
}

const TIMEOUT_MS = 150_000;
/** Room for a long answer, or for a family of sixty in one call of a tool. */
const MAX_TOKENS = 8000;
/** For models that take no more. */
const FEWER_TOKENS = 2000;

/** In the order they are tried. A family that entered its own key wants that one used. */
export async function providersFor(familyId: string): Promise<Provider[]> {
  const found: Provider[] = [];
  const [own, local, platform, on] = await Promise.all([familyModel(familyId), getModel("local"), getModel("platform"), modelsOn()]);
  if (own) found.push({ source: "own", ...own });
  if (local && on.local) found.push({ source: "local", ...local });
  if (platform && on.platform) found.push({ source: "platform", ...platform });
  return found;
}

export class ModelError extends Error {
  constructor(readonly status: number) {
    super(`Model answered ${status}`);
  }
}

/**
 * A family types the address of its own service, so that one must be public or
 * one the super admin entered too. The other two are set by the super admin, who
 * may name a machine or a proxy on the private network.
 */
async function send({ source, baseUrl, apiKey }: Omit<Provider, "model">, path: string, init: RequestInit): Promise<Response> {
  const address = `${baseUrl.replace(/\/+$/, "")}/${path}`;
  const request: RequestInit = {
    ...init,
    redirect: "error",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      ...(baseUrl.includes("anthropic") && { "anthropic-version": "2023-06-01" }),
    },
  };
  return source === "own" ? publicFetch(address, request, await operatorAddresses()) : fetch(address, request);
}

/** The names of the models a service offers; empty when it does not tell. */
export async function listModels(provider: Omit<Provider, "model">): Promise<string[]> {
  try {
    const response = await send(provider, "models", { signal: AbortSignal.timeout(8000) });
    const { data } = (await response.json()) as { data?: Array<{ id?: unknown }> };
    return (data ?? []).flatMap(({ id }) => (typeof id === "string" ? [id.slice(0, 200)] : [])).slice(0, 500);
  } catch {
    return [];
  }
}

/** One answer of the model: words, or tools it wants to use. */
export async function complete(provider: Provider, messages: Array<ChatTurn | PictureTurn>, tools: unknown[]): Promise<{ turn: ChatTurn; tokens: number; cut?: true }> {
  const request = (max_tokens: number) =>
    send(provider, "chat/completions", {
      method: "POST",
      // Some proxies answer in pieces unless told not to.
      body: JSON.stringify({ model: provider.model, messages, max_tokens, temperature: 0.2, stream: false, ...(tools.length > 0 && { tools }) }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  let response = await request(MAX_TOKENS);
  if (response.status === 400 || response.status === 422) response = await request(FEWER_TOKENS);
  if (!response.ok) throw new ModelError(response.status);
  const data = (await response.json()) as { choices?: Array<{ message?: ChatTurn; finish_reason?: string }>; usage?: { total_tokens?: number } };
  const message = data.choices?.[0]?.message;
  if (!message) throw new Error("Model gave no answer");
  return {
    turn: { role: "assistant", content: message.content ?? null, ...(message.tool_calls?.length && { tool_calls: message.tool_calls }) },
    tokens: data.usage?.total_tokens ?? 0,
    ...(data.choices?.[0]?.finish_reason === "length" && { cut: true as const }),
  };
}

export type TestResult = "ok" | "not_set" | "private" | "wrong_key" | "refused" | "too_slow" | "unreachable" | "bad_answer";
export interface Tested {
  result: TestResult;
  seconds?: number;
  status?: number;
  models?: string[];
}

/** Asks one short question, and which models there are. */
export async function testModel(provider: Provider | null): Promise<Tested> {
  if (!provider) return { result: "not_set" };
  const models = await listModels(provider);
  const start = Date.now();
  try {
    await complete(provider, [{ role: "user", content: "Trả lời một từ: được" }], []);
    return { result: "ok", seconds: Math.max(1, Math.round((Date.now() - start) / 1000)), models };
  } catch (error) {
    console.error(`[ai] test of the ${provider.source} model failed:`, error);
    if (error instanceof ModelError) return { result: error.status === 401 || error.status === 403 ? "wrong_key" : "refused", status: error.status, models };
    if (wasRefused(error)) return { result: "private", models };
    const slow = error instanceof Error && error.name === "TimeoutError";
    return { result: slow ? "too_slow" : error instanceof TypeError ? "unreachable" : "bad_answer", models };
  }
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
