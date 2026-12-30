import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { CallToolRequestSchema, ListToolsRequestSchema, type Tool } from "@modelcontextprotocol/sdk/types.js";
import { toolList, runTool } from "@/lib/assistant/tools";
import { getDb } from "@/lib/db";
import { LIVING } from "@/lib/assistant/connections";
import { takeApiKey } from "@/utils/api/keyManager";
import { checkRateLimit, getClientIp } from "@/utils/api/rateLimit";

const MAX_BODY = 64 * 1024;
const version = process.env.NEXT_PUBLIC_APP_VERSION ?? "0";

const refuse = (status: number, message: string, headers: Record<string, string> = {}) =>
  Response.json({ jsonrpc: "2.0", error: { code: -32000, message }, id: null }, { status, headers });

/**
 * The family tree for outside AI apps (Model Context Protocol). A key opens
 * one family, for reading only; living people stay unnamed unless the family
 * admin allowed it. Every request stands alone, nothing is kept between them.
 */
export async function POST(request: Request) {
  if (!checkRateLimit(`mcp:${getClientIp(request)}`, { maxTokens: 120, refillRate: 2, windowMs: 60_000 }).allowed) return refuse(429, "Too many requests");
  const key = await takeApiKey(request);
  if (key === "invalid") return refuse(401, "The key is missing, wrong or no longer valid", { "WWW-Authenticate": "Bearer" });
  if (key === "quota") return refuse(429, "This key has reached its limit");

  const server = new Server(
    { name: "gia-pha-os", title: "Gia Tộc Số", version },
    {
      capabilities: { tools: {} },
      instructions: "Gia phả của một dòng họ Việt Nam, chỉ để đọc. Mọi điều về người trong họ phải lấy từ công cụ, không đoán. Hỏi hai người gọi nhau là gì thì dùng how_related.",
    },
  );
  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: toolList({ canEdit: false, hideLiving: true }).map(({ function: { name, description, parameters } }) => ({
      name,
      description,
      inputSchema: parameters as Tool["inputSchema"],
      annotations: { readOnlyHint: true, openWorldHint: false },
    })),
  }));
  server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
    const text = await runTool(
      { db: getDb(key.familyId), familyId: key.familyId, canEdit: false, hideLiving: !key.permissions.includes(LIVING), proposals: [] },
      params.name,
      JSON.stringify(params.arguments ?? {}),
    );
    return { content: [{ type: "text", text }], ...(text.startsWith('{"error"') && { isError: true }) };
  });

  const transport = new WebStandardStreamableHTTPServerTransport({ enableJsonResponse: true, maxRequestBodySize: MAX_BODY });
  await server.connect(transport);
  return transport.handleRequest(request);
}

/** No stream is offered: the app asks, the answer comes back at once. */
export const GET = () => refuse(405, "Method not allowed", { Allow: "POST" });
export const DELETE = GET;
