import { NextResponse } from "next/server";
import { getIsAdmin, getProfile } from "@/utils/auth/queries";
import { getDb } from "@/lib/db";

async function requireAdmin() {
  const profile = await getProfile();
  if (!(await getIsAdmin())) return null;
  return profile;
}

/** GET /api/admin/subscriptions — return current active subscription */
export async function GET() {
  const profile = await requireAdmin();
  if (!profile) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const db = getDb();
  const { data: subscription, error } = await db
    .from("subscriptions")
    .select("*")
    .is("family_id", null)
    .eq("is_active", true)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error }, { status: 500 });
  }

  return NextResponse.json({ subscription: subscription ?? null });
}

/** POST /api/admin/subscriptions — create or update subscription plan */
export async function POST(req: Request) {
  const profile = await requireAdmin();
  if (!profile) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = (await req.json()) as {
    plan?: string;
    ai_requests_limit?: number;
    expires_at?: string | null;
  };

  const db = getDb();

  // Replaces the deployment's own subscription; the families' plans stay.
  await db.from("subscriptions").update({ is_active: false }).eq("family_id", null).eq("is_active", true).execute();

  const planLimits: Record<string, number> = {
    free: 0,
    basic: 100,
    pro: 1000,
    enterprise: -1,
  };
  const plan = body.plan ?? "free";
  const limit =
    body.ai_requests_limit !== undefined ? body.ai_requests_limit : (planLimits[plan] ?? 0);

  const { data, error } = await db
    .from("subscriptions")
    .insert({
      plan,
      ai_requests_limit: limit,
      ai_requests_used: 0,
      is_active: true,
      expires_at: body.expires_at ?? null,
      reset_at: new Date(
        new Date().getFullYear(),
        new Date().getMonth() + 1,
        1,
      ).toISOString(),
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error }, { status: 500 });
  return NextResponse.json({ ok: true, subscription: data });
}

/** PUT /api/admin/subscriptions — reset ai_requests_used to 0 */
export async function PUT() {
  const profile = await requireAdmin();
  if (!profile) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const db = getDb();
  const { error } = await db
    .from("subscriptions")
    .update({ ai_requests_used: 0 })
    .eq("family_id", null)
    .eq("is_active", true)
    .execute();

  if (error) return NextResponse.json({ error }, { status: 500 });
  return NextResponse.json({ ok: true });
}
