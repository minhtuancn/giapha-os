import { NextRequest } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";

export async function POST(request: NextRequest) {
  const cors = getCorsHeaders(request, "POST, OPTIONS");
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return Response.json({ error: auth.error ?? "Unauthorized" }, { status: 401, headers: cors });
  }
  if (auth.profileRole !== "admin" && auth.profileRole !== "super_admin" && auth.profileRole !== "super_admin") {
    return Response.json({ error: "Forbidden" }, { status: 403, headers: cors });
  }

  try {
    const body = await request.json();
    const familyId = (body?.family_id as string) || undefined;
    const plan = body?.plan as string;
    if (!familyId || !["free", "pro"].includes(plan)) {
      return Response.json({ error: "family_id and plan (free|pro) are required" }, { status: 400, headers: cors });
    }

    const db = getDb();
    const { data: existing } = await db
      .from("subscriptions")
      .select("id")
      .eq("family_id", familyId)
      .maybeSingle();

    let error: unknown = null;
    if (existing) {
      const res = await db
        .from("subscriptions")
        .update({ plan, is_active: true, updated_at: new Date().toISOString() })
        .eq("family_id", familyId)
        .execute();
      error = res.error;
    } else {
      const res = await db
        .from("subscriptions")
        .insert([{ family_id: familyId, plan, is_active: true }])
        .execute();
      error = res.error;
    }
    if (error) {
      return Response.json({ error: "Failed to update plan" }, { status: 500, headers: cors });
    }
    return Response.json({ ok: true, family_id: familyId, plan }, { status: 200, headers: cors });
  } catch {
    return Response.json({ error: "Internal server error" }, { status: 500, headers: cors });
  }
}

export async function OPTIONS(request: NextRequest) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "POST, OPTIONS") });
}
