import { dayInVietnam } from "@/lib/events/day";

export interface PaidOrder {
  status: string;
  currency: string;
  amount: number;
  plan: string;
  paid_at: string | null;
}

/** What came in during the last twelve months, the newest last: for plans, and as support. Only VND; other currencies are not added to it. */
export function incomeByMonth(orders: PaidOrder[], now: Date | number = Date.now()) {
  const [year, month] = dayInVietnam(now).split("-").map(Number);
  const months = Array.from({ length: 12 }, (_, index) => new Date(Date.UTC(year, month - 12 + index, 1)).toISOString().slice(0, 7));
  const sums = new Map(months.map((key) => [key, { plans: 0, support: 0 }]));
  let thisYear = 0;
  for (const { status, currency, amount, plan, paid_at } of orders) {
    if (status !== "paid" || currency !== "VND" || !paid_at) continue;
    const day = dayInVietnam(paid_at);
    if (day.startsWith(`${year}-`)) thisYear += amount;
    const sum = sums.get(day.slice(0, 7));
    if (sum) sum[plan === "support" ? "support" : "plans"] += amount;
  }
  const last = sums.get(months.at(-1)!)!;
  return { months: months.map((key) => ({ month: key, ...sums.get(key)! })), thisMonth: last.plans + last.support, thisYear };
}

export interface Brought {
  id: string;
  name: string;
  people: number;
  families: number;
  paid: number;
}
/** Who brought others here, what those made and paid; the most people first. */
export function referrers(
  profiles: Array<{ id: string; full_name: string | null; referred_by: string | null }>,
  families: Array<{ created_by: string }>,
  orders: Array<PaidOrder & { created_by: string | null }>,
): Brought[] {
  const names = new Map(profiles.map(({ id, full_name }) => [id, full_name ?? ""]));
  const sentBy = new Map(profiles.flatMap(({ id, referred_by }) => (referred_by ? [[id, referred_by] as const] : [])));
  const found = new Map<string, Brought>();
  for (const by of sentBy.values()) {
    const one = found.get(by) ?? { id: by, name: names.get(by) ?? "", people: 0, families: 0, paid: 0 };
    found.set(by, { ...one, people: one.people + 1 });
  }
  const count = (user: string | null, key: "families" | "paid", value: number) => {
    const one = found.get(sentBy.get(user ?? "") ?? "");
    if (one) one[key] += value;
  };
  for (const { created_by } of families) count(created_by, "families", 1);
  for (const { created_by, status, currency, amount } of orders) if (status === "paid" && currency === "VND") count(created_by, "paid", amount);
  return [...found.values()].sort((a, b) => b.people - a.people || b.paid - a.paid || a.name.localeCompare(b.name, "vi"));
}
