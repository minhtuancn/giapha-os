import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { CONNECTION_COLUMNS, LIVING, MAX_KEYS, READ, USES_A_DAY } from "@/lib/assistant/connections";
import { getDb } from "@/lib/db";
import { verifyAuth } from "@/utils/api/auth";
import { generateApiKey } from "@/utils/api/keyManager";
import { isFamilyAdmin } from "@/utils/api/permissions";

const input = z.object({ name: z.string().trim().min(1).max(100), living: z.boolean().default(false) });

/** Makes a key that lets an outside AI app read the active family. The key is told once. */
export async function POST(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return NextResponse.json({ error: "Unauthorized", code: "UNAUTHORIZED" }, { status: 401 });
  if (!auth.familyId || !isFamilyAdmin(auth)) return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid input", code: "VALIDATION_ERROR" }, { status: 400 });

  const db = getDb(auth.familyId);
  const { count } = await db.from("api_keys").select("id", { count: "exact", head: true }).execute();
  if ((count ?? 0) >= MAX_KEYS) return NextResponse.json({ error: "Too many keys", code: "TOO_MANY" }, { status: 409 });

  const { plainKey, prefix, hash } = generateApiKey();
  const { data, error } = await db
    .from("api_keys")
    .insert({ family_id: auth.familyId, name: parsed.data.name, key_prefix: prefix, key_hash: hash, permissions: parsed.data.living ? [READ, LIVING] : [READ], quota_limit: USES_A_DAY, quota_period: "day" })
    .select(CONNECTION_COLUMNS)
    .single();
  if (error || !data) return NextResponse.json({ error: "The key was not saved", code: "INTERNAL_ERROR" }, { status: 500 });
  return NextResponse.json({ data, key: plainKey }, { status: 201, headers: { "Cache-Control": "no-store" } });
}
