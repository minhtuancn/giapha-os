import "server-only";
import { randomBytes } from "node:crypto";
import { getDb } from "@/lib/db";
import { tell } from "@/lib/notifications/tell";
import { PRO_PRICE_VND } from "@/lib/plan/limits";
import { settleOrder, type ShownOrder } from "./orders";
import type { Receiver, Support } from "./values";
import { transferWords } from "./values";

const KEY = "payments";
/** Transfers of one account that wait for the operator at the same time. */
const MOST_WAITING = 5;
/** Codes somebody looked at without sending money; older ones are forgotten. */
const MOST_BEGUN = 30;

/** The bank account money is sent to; null while the operator gave none. */
export async function getReceiver(): Promise<Receiver | null> {
  const receiver = await getReceiverSetting();
  return receiver?.bankAccount ? receiver : null;
}
export async function getReceiverSetting(): Promise<Receiver | null> {
  const { data, error } = await getDb().from("system_settings").select("value").eq("key", KEY).maybeSingle();
  if (error) throw new Error("The payment setting cannot be read");
  return (data?.value as Receiver | undefined) ?? null;
}
export async function saveReceiver(receiver: Receiver): Promise<boolean> {
  const { error } = await getDb().from("system_settings").upsert({ key: KEY, value: receiver, updated_at: new Date().toISOString() }, { onConflict: "key" }).execute();
  return !error;
}

export interface Transfer {
  id: string;
  amount: number;
  words: string;
}
interface Row {
  note: string;
  show_name: boolean;
  payer_name: string;
  created_at: string;
  id: string;
  order_ref: string;
  family_id: string | null;
  plan: string;
  amount: number;
  status: string;
  said_at: string | null;
  created_by: string | null;
}

const mine = (userId: string) => getDb().from("payment_orders").select("*").eq("provider", "bank").eq("status", "pending").eq("created_by", userId);
const nameOf = async (userId: string) => ((await getDb().from("profiles").select("full_name").eq("id", userId).maybeSingle()).data?.full_name as string | null) ?? "";

/** Whether somebody said to have paid for this family and waits for the operator. */
export async function isWaiting(userId: string, familyId: string): Promise<boolean> {
  const { data } = await mine(userId).eq("family_id", familyId).neq("said_at", null).limit(1).execute();
  return (data ?? []).length > 0;
}

/** What a family ordered, the newest first. Whoever only looked at the code did not order anything. */
export async function ordersOf(familyId: string): Promise<Array<ShownOrder & { created_by: string | null }>> {
  const orders = (sent: boolean) => {
    const asked = getDb(familyId).from("payment_orders").select("id, provider, amount, currency, status, created_at, created_by").order("created_at", { ascending: false }).limit(20);
    return (sent ? asked.eq("status", "pending").neq("said_at", null) : asked.neq("status", "pending")).execute();
  };
  const found = await Promise.all([orders(true), orders(false)]);
  return found.flatMap(({ data }) => (data ?? []) as Array<ShownOrder & { created_by: string | null }>);
}

/** What is to be written on a transfer. The same wish gets the same words again; another one its own, since the first may be on another screen. */
export async function openTransfer(userId: string, wanted: { familyId: string } | Support): Promise<Transfer | "waiting"> {
  const familyId = "familyId" in wanted ? wanted.familyId : null;
  const plan = familyId ? "pro" : "support";
  const { data, error } = await mine(userId).execute();
  if (error) throw new Error("Orders cannot be read");
  const open = (data ?? []) as Row[];
  const same = open.filter((row) => row.plan === plan && row.family_id === familyId);
  // Paid for already: a second transfer would only be a mistake.
  if (familyId && same.some(({ said_at }) => said_at)) return "waiting";
  if (open.filter(({ said_at }) => said_at).length >= MOST_WAITING) return "waiting";
  const values = {
    amount: "amount" in wanted ? wanted.amount : PRO_PRICE_VND,
    note: "note" in wanted ? wanted.note : "",
    show_name: "name" in wanted && wanted.name !== "",
    payer_name: ("name" in wanted && wanted.name) || (await nameOf(userId)),
  };
  const begun = open.filter(({ said_at }) => !said_at);
  const again = begun.find((row) => row.plan === plan && row.family_id === familyId && Number(row.amount) === values.amount && row.note === values.note && row.show_name === values.show_name && row.payer_name === values.payer_name);
  if (again) return { id: again.id, amount: values.amount, words: transferWords(again.order_ref) };
  const orderRef = randomBytes(12).toString("hex");
  const table = () => getDb().from("payment_orders");
  if (begun.length >= MOST_BEGUN) {
    const oldest = begun.sort((a, b) => +new Date(a.created_at) - +new Date(b.created_at)).slice(0, begun.length - MOST_BEGUN + 1);
    await table().delete().in("id", oldest.map(({ id }) => id)).eq("said_at", null).execute();
  }
  const saved = await table().insert({ ...values, order_ref: orderRef, family_id: familyId, provider: "bank", plan, currency: "VND", created_by: userId }).select("id").execute();
  const id = (saved.data as Array<{ id: string }> | null)?.[0]?.id;
  if (saved.error || !id) throw new Error("The order cannot be saved");
  return { id, amount: values.amount, words: transferWords(orderRef) };
}

/** The payer says the money is on its way: whoever runs the site looks into the account. */
export async function saySent(userId: string, id: string): Promise<boolean> {
  const { data } = await mine(userId).eq("id", id).maybeSingle();
  const order = data as Row | null;
  if (!order) return false;
  if (order.said_at) return true;
  const { error } = await getDb().from("payment_orders").update({ said_at: new Date().toISOString() }).eq("id", id).execute();
  if (error) return false;
  const { data: operators } = await getDb().from("profiles").select("id").eq("role", "super_admin").eq("is_active", true).execute();
  await tell(((operators ?? []) as Array<{ id: string }>).map((one) => one.id), {
    kind: "payment_sent",
    params: { name: await nameOf(userId), words: transferWords(order.order_ref), amount: order.amount },
    link: "/admin/subscriptions",
    once: `payment_sent:${id}`,
  });
  return true;
}

/** The operator found the transfer in the account, or did not. */
export async function decideTransfer(operatorId: string, id: string, received: boolean): Promise<boolean> {
  const { data } = await getDb().from("payment_orders").select("*").eq("id", id).eq("provider", "bank").maybeSingle();
  const order = data as Row | null;
  if (!order || order.status === "paid") return false;
  if (received) {
    const result = await settleOrder({ orderRef: order.order_ref, provider: "bank", amount: order.amount, settledBy: operatorId });
    if (result !== "paid") return false;
  } else {
    const { count, error } = await getDb().from("payment_orders").update({ status: "failed", settled_by: operatorId }).in("status", ["pending"]).eq("id", id).execute();
    if (error || !count) return false;
  }
  if (order.created_by) {
    await tell([order.created_by], {
      kind: received ? "payment_received" : "payment_missing",
      params: { words: transferWords(order.order_ref), amount: order.amount, plan: order.plan },
      link: order.plan === "support" ? "/ung-ho" : "/dashboard/plan",
      once: `payment_${received ? "received" : "missing"}:${id}`,
    });
  }
  return true;
}

export interface Supporter {
  name: string;
  note: string;
  on: string;
}

/** What someone gave, or says to have sent. */
export async function supportOf(userId: string): Promise<ShownOrder[]> {
  const { data } = await getDb()
    .from("payment_orders")
    .select("id, provider, amount, currency, status, created_at, said_at")
    .eq("created_by", userId)
    .eq("plan", "support")
    .order("created_at", { ascending: false })
    .limit(50)
    .execute();
  return ((data ?? []) as Array<ShownOrder & { said_at: string | null }>).filter(({ status, said_at }) => status !== "pending" || said_at);
}

/** Those who agreed to be named; never how much they gave. */
export async function supporters(): Promise<Supporter[]> {
  const { data } = await getDb()
    .from("payment_orders")
    .select("payer_name, note, paid_at")
    .eq("plan", "support")
    .eq("status", "paid")
    .eq("show_name", true)
    .order("paid_at", { ascending: false })
    .limit(100)
    .execute();
  return ((data ?? []) as Array<{ payer_name: string; note: string; paid_at: string }>).filter((row) => row.payer_name).map((row) => ({ name: row.payer_name, note: row.note, on: row.paid_at }));
}
