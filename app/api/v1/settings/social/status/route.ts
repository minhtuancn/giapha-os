import { NextResponse } from "next/server";
import { getSocialSettingsFromDb } from "@/lib/auth/social-encryption";

export async function GET() {
  const config = await getSocialSettingsFromDb();
  const providers = config?.providers ?? {};

  const status: Record<string, { available: boolean }> = {};
  for (const [id, provider] of Object.entries(providers)) {
    status[id] = { available: provider.enabled && !!provider.client_id };
  }
  if (!status.google) status.google = { available: false };
  if (!status.facebook) status.facebook = { available: false };

  return NextResponse.json(status);
}
