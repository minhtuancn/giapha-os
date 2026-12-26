import { NextRequest, NextResponse } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { isFamilyAdmin, tenantScope } from "@/utils/api/permissions";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import { decrypt } from "@/utils/encryption";
import { publicFetch } from "@/utils/publicFetch";

function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: getCorsHeaders(new Request("http://localhost"), "POST, OPTIONS") });
}

export async function OPTIONS() {
  const _unusedFamilyId = undefined; // TODO: add request param
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(new Request("http://localhost"), "POST, OPTIONS") });
}

/** POST /api/v1/ai/config/test → verify AI connection */
export async function POST(req: NextRequest) {
  const auth = await verifyAuth(req);
  if (!auth.valid) return json({ error: "Unauthorized" }, 401);
  if (!isFamilyAdmin(auth)) {
    return json({ error: "Forbidden: admin only" }, 403);
  }

  const db = getDb(tenantScope(auth));
  const { data: config } = await db
    .from("ai_configs")
    .select("provider, model, base_url, api_key_encrypted, is_active")
    .eq("family_id", auth.familyId ?? "")
    .single();

  if (!config || !(config as any).is_active) {
    return json({ ok: false, error: "AI not configured or inactive" }, 400);
  }

  const { model, base_url, api_key_encrypted } = config as any;
  const apiKey = decrypt(api_key_encrypted);
  const endpoint = base_url.replace(/\/$/, "") + "/chat/completions";

  try {
    const res = await publicFetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        ...(base_url.includes("anthropic") ? { "anthropic-version": "2023-06-01" } : {}),
      },
      body: JSON.stringify({
        model: model || "gpt-4o-mini",
        messages: [{ role: "user", content: "hi" }],
        max_tokens: 5,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      return json({ ok: false, error: `${res.status}: ${errText.slice(0, 200)}` });
    }

    return json({ ok: true });
  } catch (e) {
    return json({ ok: false, error: (e as Error).message });
  }
}