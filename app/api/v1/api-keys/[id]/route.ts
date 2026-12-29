import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { verifyAuth } from "@/utils/api/auth";
import { isFamilyAdmin } from "@/utils/api/permissions";
import { z } from "zod";

/** Takes a key back: the app that uses it is shut out at once. */
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return NextResponse.json({ error: "Unauthorized", code: "UNAUTHORIZED" }, { status: 401 });
  if (!auth.familyId || !isFamilyAdmin(auth)) return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  const { id } = await params;
  const db = getDb(auth.familyId);
  const { data } = z.guid().safeParse(id).success ? await db.from("api_keys").select("id").eq("id", id).maybeSingle() : { data: null };
  if (!data) return NextResponse.json({ error: "API key not found", code: "NOT_FOUND" }, { status: 404 });
  const { error } = await db.from("api_keys").delete().eq("id", id).execute();
  if (error) return NextResponse.json({ error: "The key was not removed", code: "INTERNAL_ERROR" }, { status: 500 });
  return NextResponse.json({ ok: true });
}
