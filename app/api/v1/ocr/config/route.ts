import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import { verifyAuth } from "@/utils/api/auth";
import { encrypt, keyHint } from "@/utils/encryption";

const ALLOWED_PROVIDERS = ["google-vision", "tesseract"] as const;
type OcrProviderName = (typeof ALLOWED_PROVIDERS)[number];

type DatabaseError = { code?: string } | null | undefined;

function isMissingConfigError(error: DatabaseError) {
  return error?.code === "PGRST116";
}

function json(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: getCorsHeaders(new Request("http://localhost"), "GET, PUT, OPTIONS"),
  });
}

function isOcrProvider(value: unknown): value is OcrProviderName {
  return typeof value === "string" && ALLOWED_PROVIDERS.includes(value as OcrProviderName);
}

export async function OPTIONS() {
  const _unusedFamilyId = undefined; // TODO: add request param
  return new NextResponse(null, {
    status: 204,
    headers: getCorsHeaders(new Request("http://localhost"), "GET, PUT, OPTIONS"),
  });
}

export async function GET(req: NextRequest) {
  const familyId = req.headers ? req.headers.get("x-family-id") || undefined : undefined;
  const auth = await verifyAuth(req);
  if (!auth.valid) return json({ error: "Unauthorized" }, 401);
  if (auth.userRole !== "admin") return json({ error: "Forbidden: admin only" }, 403);
  if (!auth.familyId) return json({ error: "Forbidden: family context required" }, 403);

  const { data, error } = (await getDb(familyId)
    .from("ocr_configs")
    .select("provider, api_key_hint, is_active")
    .eq("family_id", auth.familyId)
    .single()) as { data: { provider: OcrProviderName; api_key_hint: string | null; is_active: boolean } | null; error: unknown };

  if (error && !isMissingConfigError(error as DatabaseError)) {
    return json({ error: "Failed to load OCR configuration" }, 500);
  }

  if (!data) {
    return json({ configured: false });
  }

  return json({
    configured: true,
    provider: data.provider,
    api_key_hint: data.api_key_hint,
    is_active: data.is_active,
  });
}

export async function PUT(req: NextRequest) {
  const auth = await verifyAuth(req);
  if (!auth.valid) return json({ error: "Unauthorized" }, 401);
  if (auth.userRole !== "admin") return json({ error: "Forbidden: admin only" }, 403);
  if (!auth.familyId) return json({ error: "Forbidden: family context required" }, 403);

  let body: { provider?: unknown; api_key?: unknown; is_active?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  if (!isOcrProvider(body.provider)) {
    return json({ error: "Invalid provider" }, 400);
  }

  if (body.is_active !== undefined && typeof body.is_active !== "boolean") {
    return json({ error: "Invalid is_active" }, 400);
  }

  if (body.api_key !== undefined && typeof body.api_key !== "string") {
    return json({ error: "Invalid api_key" }, 400);
  }

  try {
    const familyId = auth.familyId;
    const db = getDb(familyId);
    const { data: existing, error: lookupError } = (await db
      .from("ocr_configs")
      .select("id, api_key_encrypted")
      .eq("family_id", familyId)
      .single()) as { data: { id: string; api_key_encrypted: string | null } | null; error: unknown };

    if (lookupError && !isMissingConfigError(lookupError as DatabaseError)) {
      return json({ error: "Failed to save OCR configuration" }, 500);
    }

    const apiKey = body.api_key?.trim();
    if (body.provider === "google-vision" && !apiKey && !existing?.api_key_encrypted) {
      return json({ error: "api_key is required for Google Vision setup" }, 400);
    }

    const update: Record<string, unknown> = {
      provider: body.provider,
      is_active: body.is_active ?? true,
      updated_at: new Date().toISOString(),
    };

    if (body.provider === "tesseract") {
      update.api_key_encrypted = null;
      update.api_key_hint = null;
    } else if (apiKey) {
      update.api_key_encrypted = encrypt(apiKey);
      update.api_key_hint = keyHint(apiKey);
    }

    const { error } = existing
      ? await db.from("ocr_configs").update(update).eq("family_id", familyId).execute()
      : await db
        .from("ocr_configs")
        .insert({ family_id: familyId, created_by: auth.userId, ...update })
        .execute();

    if (error) {
      return json({ error: "Failed to save OCR configuration" }, 500);
    }

    return json({ ok: true });
  } catch {
    return json({ error: "Failed to save OCR configuration" }, 500);
  }
}
