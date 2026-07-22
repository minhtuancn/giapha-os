import { NextRequest, NextResponse } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import { encrypt, keyHint } from "@/utils/encryption";

const ALLOWED_PROVIDERS = ["openai", "anthropic", "openrouter", "custom"];

const DEFAULT_BASE_URLS: Record<string, string> = {
  openai: "https://api.openai.com/v1",
  anthropic: "https://api.anthropic.com/v1",
  openrouter: "https://openrouter.ai/api/v1",
  custom: "",
};

function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: getCorsHeaders(new Request("http://localhost"), "GET, PUT, OPTIONS") });
}

export async function OPTIONS() {
  const _unusedFamilyId = undefined; // TODO: add request param
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(new Request("http://localhost"), "GET, PUT, OPTIONS") });
}

/** GET /api/v1/ai/config → returns config WITHOUT raw key */
export async function GET(req: NextRequest) {
  const familyId = req.headers ? req.headers.get("x-family-id") || undefined : undefined;
  const auth = await verifyAuth(req);
  if (!auth.valid) return json({ error: "Unauthorized" }, 401);
  if (auth.userRole !== "admin") {
    return json({ error: "Forbidden: admin only" }, 403);
  }

  const db = getDb(familyId);
  const { data, error } = (await db
    .from("ai_configs")
    .select("id, provider, model, base_url, api_key_hint, is_active")
    .eq("family_id", auth.familyId ?? "")
    .single()) as unknown as { data: any; error: any };

  if (error || !data) {
    return json({ configured: false });
  }

  return json({
    configured: true,
    provider: (data as any).provider,
    model: (data as any).model,
    base_url: (data as any).base_url,
    api_key_hint: (data as any).api_key_hint,
    is_active: (data as any).is_active,
  });
}

/** PUT /api/v1/ai/config → upsert encrypted config */
export async function PUT(req: NextRequest) {
  const familyId = req.headers ? req.headers.get("x-family-id") || undefined : undefined;
  const auth = await verifyAuth(req);
  if (!auth.valid) return json({ error: "Unauthorized" }, 401);
  if (auth.userRole !== "admin") {
    return json({ error: "Forbidden: admin only" }, 403);
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  const { provider, model, base_url, api_key, is_active } = body;

  if (provider && !ALLOWED_PROVIDERS.includes(provider)) {
    return json({ error: "Invalid provider" }, 400);
  }

  const db = getDb(familyId);
  const _authFamilyId = auth.familyId ?? "";

  const existing = await db
    .from("ai_configs")
    .select("id, api_key_encrypted")
    .eq("family_id", familyId)
    .single();

  const update: Record<string, unknown> = {
    provider: provider ?? "openai",
    model: model ?? "gpt-4o-mini",
    base_url: base_url ?? DEFAULT_BASE_URLS[provider ?? "openai"] ?? "https://api.openai.com/v1",
    is_active: is_active ?? true,
    updated_at: new Date().toISOString(),
  };

  // Only re-encrypt if a new key is provided
  if (api_key && api_key.trim().length > 0) {
    update.api_key_encrypted = encrypt(api_key.trim());
    update.api_key_hint = keyHint(api_key.trim());
  } else if (!existing.data) {
    return json({ error: "api_key is required for first-time setup" }, 400);
  }

  if (existing.data) {
    await db.from("ai_configs").update(update).eq("family_id", familyId).execute();
  } else {
    await db
      .from("ai_configs")
      .insert({
        family_id: familyId,
        created_by: auth.userId,
        ...update,
      })
      .execute();
  }

  return json({ ok: true });
}