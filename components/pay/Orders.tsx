import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { getDates } from "@/lib/display";
import type { ShownOrder } from "@/lib/payment/orders";
import { money } from "@/utils/money";

/** What someone paid, with the receipts. */
export default async function Orders({ orders }: { orders: ShownOrder[] }) {
  const [t, p, dates] = await Promise.all([getTranslations("pricing"), getTranslations("payments"), getDates()]);
  return (
    <ul className="divide-y divide-stone-200 dark:divide-stone-700">
      {orders.map((order) => (
        <li key={order.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-base">
          <span className="text-stone-700 dark:text-stone-200">
            {dates.day(order.created_at)} · {p(`providers.${order.provider}`)}
          </span>
          <span className="flex items-center gap-3">
            <span className="text-right">
              <span className="block font-semibold text-stone-900 dark:text-stone-100">{money(order.amount, order.currency)}</span>
              <span className="block text-sm text-stone-600 dark:text-stone-300">{t(`plan.status.${order.status === "paid" || order.status === "failed" ? order.status : "pending"}`)}</span>
            </span>
            {order.status === "paid" && (
              <Link href={`/dashboard/plan/receipt/${order.id}`} className="btn min-h-11">
                {p("receipt")}
              </Link>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}
