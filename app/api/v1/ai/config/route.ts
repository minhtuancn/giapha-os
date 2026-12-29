import { NextRequest } from "next/server";
import { removeFamilyModel, saveFamilyModel, viewFamilyModel } from "@/lib/assistant/own";
import { verifyAuth } from "@/utils/api/auth";
import { getCorsHeaders } from "@/utils/api/cors";
import { isFamilyAdmin } from "@/utils/api/permissions";

const METHODS = "GET, PUT, DELETE, OPTIONS";
const ADDRESSES = {
  openai: "https://api.openai.com/v1",
  anthropic: "https://api.anthropic.com/v1",
  openrouter: "https://openrouter.ai/api/v1",
  custom: "",
};
const isProvider = (value: unknown): value is keyof typeof ADDRESSES => typeof value === "string" && Object.hasOwn(ADDRESSES, value);

const json = (request: Request, data: unknown, status = 200) => Response.json(data, { status, headers: getCorsHeaders(request, METHODS) });
const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");

/** The admin of the active family, or the answer that refuses the caller. */
async function admin(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return { refused: json(request, { error: "Unauthorized" }, 401) };
  if (!isFamilyAdmin(auth)) return { refused: json(request, { error: "Forbidden: admin only" }, 403) };
  if (!auth.familyId) return { refused: json(request, { error: "No family context" }, 400) };
  return { familyId: auth.familyId, userId: auth.userId! };
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, METHODS) });
}

/** GET /api/v1/ai/config → the family's own model; of its key only the end. */
export async function GET(request: NextRequest) {
  const caller = await admin(request);
  if (caller.refused) return caller.refused;
  return json(request, await viewFamilyModel(caller.familyId));
}

/** PUT /api/v1/ai/config → saves it; the key is stored encrypted. */
export async function PUT(request: NextRequest) {
  const caller = await admin(request);
  if (caller.refused) return caller.refused;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return json(request, { error: "Invalid JSON" }, 400);
  const provider = body.provider ?? "openai";
  if (!isProvider(provider)) return json(request, { error: "Invalid provider" }, 400);
  const model = text(body.model, 200);
  if (!model) return json(request, { error: "model is required", code: "no_model" }, 400);

  const problem = await saveFamilyModel(caller.familyId, caller.userId, {
    provider,
    model,
    baseUrl: text(body.base_url, 500) || ADDRESSES[provider],
    apiKey: text(body.api_key, 1000) || undefined,
    enabled: body.is_active !== false,
  });
  if (problem) return json(request, { error: "Not saved", code: problem }, 400);
  return json(request, await viewFamilyModel(caller.familyId));
}

/** DELETE /api/v1/ai/config → forgets address and key. */
export async function DELETE(request: NextRequest) {
  const caller = await admin(request);
  if (caller.refused) return caller.refused;
  await removeFamilyModel(caller.familyId);
  return json(request, await viewFamilyModel(caller.familyId));
}
