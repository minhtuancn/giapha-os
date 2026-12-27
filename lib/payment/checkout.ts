import type { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { verifyAuth } from "@/utils/api/auth";
import { getCorsHeaders } from "@/utils/api/cors";

/** The family the caller wants to pay for, or the response that refuses it. */
export async function authorizeCheckout(
  request: NextRequest,
): Promise<{ familyId: string; userId?: string } | Response> {
  const refuse = (error: string, status: number) =>
    Response.json({ error }, { status, headers: getCorsHeaders(request, "POST, OPTIONS") });

  const auth = await verifyAuth(request);
  if (!auth.valid) return refuse("Unauthorized", 401);
  const body = await request.json().catch(() => null);
  const familyId = typeof body?.family_id === "string" ? body.family_id : "";
  if (!familyId) return refuse("family_id is required", 400);

  // Any relative may pay, for a family they belong to.
  const { data: membership } = await getDb()
    .from("family_members")
    .select("family_id")
    .eq("user_id", auth.userId)
    .eq("family_id", familyId)
    .maybeSingle();
  return membership ? { familyId, userId: auth.userId } : refuse("Forbidden", 403);
}

/** Sends the payer's browser from the gateway back to the plan page. */
export async function redirectToPlan(result: "paid" | "failed", familyId?: string | null): Promise<Response> {
  const query = new URLSearchParams({ payment: result });
  if (familyId) {
    const { data } = await getDb().from("families").select("slug").eq("id", familyId).maybeSingle();
    if (data) query.set("family", (data as { slug: string }).slug);
  }
  return new Response(null, { status: 303, headers: { Location: `/dashboard/plan?${query}` } });
}
