import "server-only";
import { getDb } from "@/lib/db";
import { dayInVietnam } from "@/lib/events/day";
import type { PaymentProvider } from "./orders";
import { incomeByMonth, referrers } from "./report";
import { transferWords } from "./values";

export interface OrderRow {
  id: string;
  words: string;
  provider: PaymentProvider;
  plan: string;
  status: string;
  amount: number;
  currency: string;
  payer: string;
  family: string;
  note: string;
  at: string;
  paidAt: string | null;
  saidAt: string | null;
}
interface Stored {
  id: string;
  order_ref: string;
  family_id: string | null;
  provider: PaymentProvider;
  plan: string;
  amount: number;
  currency: string;
  status: string;
  created_by: string | null;
  created_at: string;
  paid_at: string | null;
  payer_name: string;
  note: string;
  said_at: string | null;
}

/** Everything the operator sees of money: across all families, for the super admin only. */
export async function paymentOverview() {
  const db = getDb();
  const [orders, profiles, families, plans] = await Promise.all([
    db.from("payment_orders").select("*").order("created_at", { ascending: false }).execute(),
    db.from("profiles").select("id, full_name, referred_by").execute(),
    db.from("families").select("id, name, created_by, status").execute(),
    db.from("subscriptions").select("family_id, plan, is_active, expires_at").execute(),
  ]);
  const failed = [orders, profiles, families, plans].find(({ error }) => error);
  if (failed) throw new Error("The payments cannot be read");
  const stored = (orders.data ?? []) as Stored[];
  const people = (profiles.data ?? []) as Array<{ id: string; full_name: string | null; referred_by: string | null }>;
  const all = (families.data ?? []) as Array<{ id: string; name: string; created_by: string; status: string }>;
  const nameOf = new Map(people.map(({ id, full_name }) => [id, full_name ?? ""]));
  const familyOf = new Map(all.map(({ id, name }) => [id, name]));
  const rows: OrderRow[] = stored.map((one) => ({
    id: one.id,
    words: transferWords(one.order_ref),
    provider: one.provider,
    plan: one.plan,
    status: one.status,
    amount: one.amount,
    currency: one.currency,
    payer: one.payer_name || nameOf.get(one.created_by ?? "") || "",
    family: familyOf.get(one.family_id ?? "") ?? "",
    note: one.note,
    at: one.created_at,
    paidAt: one.paid_at,
    saidAt: one.said_at,
  }));
  const pro = ((plans.data ?? []) as Array<{ family_id: string | null; plan: string; is_active: boolean | null; expires_at: string | null }>)
    .filter(({ family_id, plan, is_active }) => family_id && familyOf.has(family_id) && plan === "pro" && is_active !== false)
    .map(({ family_id, expires_at }) => ({ familyId: family_id!, name: familyOf.get(family_id!)!, until: expires_at ? dayInVietnam(expires_at) : "", ended: Boolean(expires_at && new Date(expires_at) < new Date()) }))
    // Those that end first come first; those without an end last.
    .sort((a, b) => (a.until || "9999").localeCompare(b.until || "9999"));
  return {
    rows,
    waiting: rows.filter(({ status, provider, saidAt }) => status === "pending" && provider === "bank" && saidAt),
    income: incomeByMonth(stored),
    referrers: referrers(people, all.filter(({ status }) => status !== "deleted"), stored),
    pro,
  };
}
