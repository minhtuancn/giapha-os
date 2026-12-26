import { NextRequest, NextResponse } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { isPlatformAdmin } from "@/utils/api/permissions";
import { getSocialSettingsFromDb, saveSocialSettingsToDb, encryptValue } from "@/lib/auth/social-encryption";

const DEFAULT_PROVIDERS: Record<string, { enabled: boolean; client_id: string; client_secret: string; callback_url: string; label: string }> = {
  google: { enabled: false, client_id: "", client_secret: "", callback_url: "/api/v1/auth/social/callback/google", label: "Google" },
  facebook: { enabled: false, client_id: "", client_secret: "", callback_url: "/api/v1/auth/social/callback/facebook", label: "Facebook" },
};

export async function GET(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!isPlatformAdmin(auth)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const config = await getSocialSettingsFromDb();
  const providers = config?.providers ?? {};

  const safeProviders: Record<string, Record<string, unknown>> = {};
  for (const [id, provider] of Object.entries(providers)) {
    safeProviders[id] = {
      enabled: provider.enabled,
      callback_url: provider.callback_url,
      label: provider.label,
      has_client_id: !!provider.client_id,
      has_client_secret: !!provider.client_secret,
    };
  }

  return NextResponse.json({ providers: safeProviders });
}

export async function PUT(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!isPlatformAdmin(auth)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await request.json();
  const existing = await getSocialSettingsFromDb();
  const providers = existing?.providers ?? {};

  for (const [id, updates] of Object.entries(body.providers || {})) {
    const current = providers[id] || { ...DEFAULT_PROVIDERS[id] };
    if (!current) continue;

    if (typeof (updates as any).enabled === "boolean") current.enabled = (updates as any).enabled;
    if ((updates as any).client_id) current.client_id = await encryptValue((updates as any).client_id);
    if ((updates as any).client_secret) current.client_secret = await encryptValue((updates as any).client_secret);

    providers[id] = current;
  }

  await saveSocialSettingsToDb({ providers });

  return NextResponse.json({ success: true });
}
