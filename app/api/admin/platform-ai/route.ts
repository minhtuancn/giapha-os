import { NextRequest, NextResponse } from "next/server";
import { getIsAdmin } from "@/utils/supabase/queries";
import { getDb } from "@/lib/db";

export async function POST(req: NextRequest) {
  const isAdmin = await getIsAdmin();
  if (!isAdmin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await req.json()) as {
    platform_ai_api_key?: string;
    platform_ai_model?: string;
    platform_ai_base_url?: string;
  };

  const upserts = Object.entries(body)
    .filter(([, v]) => v !== undefined)
    .map(([key, value]) => ({ setting_key: key, setting_value: value as string }));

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
