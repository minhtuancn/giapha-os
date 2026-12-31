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
export async function complete(
  provider: Provider,
  messages: Array<ChatTurn | PictureTurn>,
  tools: unknown[],
  /** With it, the answer is asked for in pieces, and each piece of words comes here as it comes. */
  onText?: (piece: string) => void,
): Promise<{ turn: ChatTurn; tokens: number; cut?: true }> {
  const request = (max_tokens: number, pieces: boolean) =>
    send(provider, "chat/completions", {
      method: "POST",
      // Some proxies answer in pieces unless told not to.
      body: JSON.stringify({
        model: provider.model,
        messages,
        max_tokens,
        temperature: 0.2,
        stream: pieces,
        ...(pieces && { stream_options: { include_usage: true } }),
        ...(tools.length > 0 && { tools }),
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  const refused = (response: Response) => response.status === 400 || response.status === 422;
  let response = await request(MAX_TOKENS, Boolean(onText));
  // A service that does not take what pieces need is asked as before, whole.
  if (onText && refused(response)) return complete(provider, messages, tools);
  if (refused(response)) response = await request(FEWER_TOKENS, false);
  if (!response.ok) throw new ModelError(response.status);
  // A service that cannot answer in pieces answers whole, as without onText.
  if (onText && response.body && (response.headers.get("content-type") ?? "").includes("text/event-stream")) {
    const pieced = await readPieces(response.body, onText);
    // Pieces of a kind not understood leave nothing: then it is asked again, for the answer whole.
    if (pieced.turn.content || pieced.turn.tool_calls?.length || pieced.cut) return pieced;
    return complete(provider, messages, tools);
  }
  const data = (await response.json()) as { choices?: Array<{ message?: ChatTurn; finish_reason?: string }>; usage?: { total_tokens?: number } };
  const message = data.choices?.[0]?.message;
  if (!message) throw new Error("Model gave no answer");
  return {
    turn: { role: "assistant", content: message.content ?? null, ...(message.tool_calls?.length && { tool_calls: message.tool_calls }) },
    tokens: data.usage?.total_tokens ?? 0,
    ...(data.choices?.[0]?.finish_reason === "length" && { cut: true as const }),
  };
}

/** An answer that comes in pieces (server-sent events of the OpenAI kind), put back together. */
export async function readPieces(body: ReadableStream<Uint8Array>, onText: (piece: string) => void): Promise<{ turn: ChatTurn; tokens: number; cut?: true }> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let content = "";
  let tokens = 0;
  let finish: string | null = null;
  let ended = false;
  const calls: ToolCall[] = [];
  let rest = "";
  const take = (line: string) => {
    if (!line.startsWith("data:")) return;
    const data = line.slice(5).trim();
    if (data === "[DONE]") ended = true;
    if (!data || data === "[DONE]") return;
    let chunk: { error?: unknown; choices?: Array<{ delta?: { content?: string | null; tool_calls?: Array<{ index?: number; id?: string; type?: string; function?: { name?: string; arguments?: string } }> }; finish_reason?: string | null }>; usage?: { total_tokens?: number } | null };
    try {
      chunk = JSON.parse(data);
    } catch {
      return;
    }
    // A service may fail half way and say so in the stream: the answer is then not taken as given.
    if (chunk.error) throw new Error(`Model failed while answering: ${JSON.stringify(chunk.error).slice(0, 200)}`);
    if (chunk.usage?.total_tokens) tokens = chunk.usage.total_tokens;
    const choice = chunk.choices?.[0];
    if (!choice) return;
    if (choice.finish_reason) finish = choice.finish_reason;
    const piece = choice.delta?.content;
    if (piece) {
      content += piece;
      onText(piece);
    }
    for (const part of choice.delta?.tool_calls ?? []) {
      const index = part.index ?? calls.length;
      const call = (calls[index] ??= { id: "", type: "function", function: { name: "", arguments: "" } });
      if (part.id) call.id = part.id;
      if (part.function?.name) call.function.name += part.function.name;
      if (part.function?.arguments) call.function.arguments += part.function.arguments;
    }
  };
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      const lines = (rest + decoder.decode(value, { stream: true })).split(/\r?\n/);
      rest = lines.pop() ?? "";
      lines.forEach(take);
    }
    take(rest);
  } catch (error) {
    void reader.cancel().catch(() => undefined);
    throw error;
  }
  // Broken off before it said it was done: not an answer.
  if (!finish && !ended) throw new Error("Model answer broke off");
  const tool_calls = calls.filter(Boolean).map((call, index) => ({ ...call, id: call.id || `call_${index}` }));
  return {
    turn: { role: "assistant", content: content || null, ...(tool_calls.length && { tool_calls }) },
    tokens,
    ...(finish === "length" && { cut: true as const }),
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
