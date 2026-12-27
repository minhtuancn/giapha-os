import { randomBytes } from "crypto";
import { getDb } from "@/lib/db";
import type { DatabaseAdapter } from "@/lib/db/types";

export type PaymentProvider = "vnpay" | "alipay" | "wechat";
export type Settlement = "paid" | "already_paid" | "not_found" | "wrong_amount";

const YEAR_MS = 365 * 24 * 3600 * 1000;

/** Records what the family is about to pay; the gateway echoes the reference back. */
export async function createOrder(order: {
  familyId: string;
  userId?: string;
  provider: PaymentProvider;
  amount: number;
  currency: "VND" | "CNY";
}): Promise<string> {
  const orderRef = randomBytes(12).toString("hex");
  const { error } = await getDb([order.familyId])
    .from("payment_orders")
    .insert({
      order_ref: orderRef,
      family_id: order.familyId,
      provider: order.provider,
      amount: order.amount,
      currency: order.currency,
      created_by: order.userId ?? null,
    })
    .execute();
  if (error) throw new Error(`Could not record the order: ${error}`);
  return orderRef;
}

export async function findOrder(orderRef: string, provider: PaymentProvider) {
  const { data } = await getDb()
    .from("payment_orders")
    .select("order_ref, family_id, amount, status")
    .eq("order_ref", orderRef)
    .eq("provider", provider)
    .maybeSingle();
  return data as { order_ref: string; family_id: string | null; amount: number; status: string } | null;
}

/**
 * Applies a payment the gateway confirmed (the caller has checked its
 * signature). Gateways repeat confirmations, and a result link can be opened
 * again, so only the first one counts. Throws when nothing could be saved.
 */
export async function settleOrder(payment: {
  orderRef: string;
  provider: PaymentProvider;
  amount: number;
  providerRef?: string;
}): Promise<Settlement> {
  const order = await findOrder(payment.orderRef, payment.provider);
  if (!order?.family_id) return "not_found";
  if (order.amount !== payment.amount) return "wrong_amount";
  const familyId = order.family_id;

  return getDb().transaction(async (tx) => {
    const { count, error } = await tx
      .from("payment_orders")
      .update({ status: "paid", paid_at: new Date().toISOString(), provider_ref: payment.providerRef ?? null })
      .eq("order_ref", order.order_ref)
      .neq("status", "paid")
      .execute();
    if (error) throw new Error(`Could not settle the order: ${error}`);
    if (!count) return "already_paid";
    await extendPro(tx, familyId);
    return "paid";
  });
}

export async function failOrder(orderRef: string, provider: PaymentProvider): Promise<void> {
  await getDb()
    .from("payment_orders")
    .update({ status: "failed" })
    .eq("order_ref", orderRef)
    .eq("provider", provider)
    .eq("status", "pending")
    .execute();
}

/** One more year, counted from the end of the current one if it is still running. */
async function extendPro(db: DatabaseAdapter, familyId: string): Promise<void> {
  const { data } = await db
    .from("subscriptions")
    .select("plan, expires_at")
    .eq("family_id", familyId)
    .maybeSingle();
  const current = data as { plan: string; expires_at: string | null } | null;

  const running = current?.plan === "pro";
  const end = running && current.expires_at ? new Date(current.expires_at).getTime() : 0;
  // An administrator can give Pro without an end date: paying must not add one.
  const expiresAt =
    running && !current.expires_at ? null : new Date(Math.max(Date.now(), end) + YEAR_MS).toISOString();
  const values = { plan: "pro", is_active: true, expires_at: expiresAt, updated_at: new Date().toISOString() };

  const { error } = current
    ? await db.from("subscriptions").update(values).eq("family_id", familyId).execute()
    : await db.from("subscriptions").insert({ family_id: familyId, ...values }).execute();
  if (error) throw new Error(`Could not extend the plan: ${error}`);
}
