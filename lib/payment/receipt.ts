import "server-only";
import { getDb } from "@/lib/db";
import type { PaymentProvider } from "./orders";

export interface Receipt {
  orderRef: string;
  provider: PaymentProvider;
  plan: string;
  amount: number;
  currency: string;
  paidAt: string;
  payer: string;
  payerId: string | null;
  familyId: string | null;
  family: string;
}

/** A payment that arrived; the caller checks who may see it. */
export async function receiptOf(id: string): Promise<Receipt | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = getDb();
  const { data: order } = await db.from("payment_orders").select("*").eq("id", id).eq("status", "paid").maybeSingle();
  if (!order?.paid_at) return null;
  const [family, payer] = await Promise.all([
    order.family_id ? db.from("families").select("name").eq("id", order.family_id).maybeSingle() : { data: null },
    !order.payer_name && order.created_by ? db.from("profiles").select("full_name").eq("id", order.created_by).maybeSingle() : { data: null },
  ]);
  return {
    orderRef: order.order_ref,
    provider: order.provider,
    plan: order.plan,
    amount: order.amount,
    currency: order.currency,
    paidAt: order.paid_at,
    payer: order.payer_name || payer.data?.full_name || "",
    payerId: order.created_by,
    familyId: order.family_id,
    family: family.data?.name ?? "",
  };
}
