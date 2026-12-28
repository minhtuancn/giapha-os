import { NextRequest, NextResponse } from "next/server";
import { getIsAdmin } from "@/utils/auth/queries";
import { LIMIT_KEYS } from "@/lib/assistant/quota";
import { getDb } from "@/lib/db";

const PROVIDER_KEYS = ["platform_ai_api_key", "platform_ai_model", "platform_ai_base_url"];

export async function POST(req: NextRequest) {
  const isAdmin = await getIsAdmin();
  if (!isAdmin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const limits: string[] = Object.values(LIMIT_KEYS);
  const upserts = [...PROVIDER_KEYS, ...limits]
    .filter((key) => typeof body[key] === "string")
    .map((key) => ({ setting_key: key, setting_value: (body[key] as string).trim() }));
  if (upserts.some(({ setting_key, setting_value }) => limits.includes(setting_key) && !/^\d{0,7}$/.test(setting_value))) {
    return NextResponse.json({ error: "Limits must be whole numbers" }, { status: 400 });
  }

  if (upserts.length === 0) {
    return NextResponse.json({ error: "No settings provided" }, { status: 400 });
  }

  // Upsert each setting individually since the adapter upsert takes a single record
  const db = getDb();
  for (const upsert of upserts) {
    const { error } = await db
      .from("family_settings")
      .upsert(upsert, { onConflict: "setting_key" })
      .execute();

    if (error) {
      return NextResponse.json({ error }, { status: 500 });
    }
  }

  return NextResponse.json({ ok: true });
}
