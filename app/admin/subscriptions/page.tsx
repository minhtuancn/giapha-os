// app/admin/subscriptions/page.tsx
import { getDates } from "@/lib/display";
import { getIsAdmin } from "@/utils/auth/queries";
import {CreditCard} from "@phosphor-icons/react/ssr"
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import SubscriptionManager from "@/components/SubscriptionManager";
import { getTranslations } from "next-intl/server";

export const dynamic = "force-dynamic";

interface ResetEntry {
  reset_by: string;
  reset_at: string;
  quota_at_reset: number;
}

interface SubscriptionRow {
  id: string;
  family_id: string | null;
  plan: string;
  ai_requests_used: number;
  ai_requests_limit: number;
  reset_history: ResetEntry[];
}

export default async function AdminSubscriptionsPage() {
  const show = await getDates();
  const t = await getTranslations("admin");
  const isAdmin = await getIsAdmin();
  if (!isAdmin) redirect("/dashboard");

  const db = getDb();
  const { data: subscriptions } = await db
    .from("subscriptions")
    .select("id, family_id, plan, ai_requests_used, ai_requests_limit, reset_history")
    .execute();

  // Flatten all reset history entries (with subscription context)
  const allResets: Array<ResetEntry & { subscriptionId: string; plan: string }> = [];
  for (const sub of (subscriptions ?? []) as SubscriptionRow[]) {
    const history = Array.isArray(sub.reset_history) ? sub.reset_history : [];
    for (const entry of history) {
      allResets.push({ ...entry, subscriptionId: sub.id, plan: sub.plan });
    }
  }
  allResets.sort(
    (a, b) => new Date(b.reset_at).getTime() - new Date(a.reset_at).getTime(),
  );

  return (
    <div className="max-w-3xl mx-auto space-y-8 px-4 sm:px-6 py-8">
      <div className="flex items-center gap-3">
        <CreditCard weight="duotone" className="size-6 text-teal-600 dark:text-teal-400" />
        <div>
          <h1 className="text-2xl font-serif font-bold text-stone-900 dark:text-stone-100">{t("subscriptions.title")}</h1>
          <p className="text-sm text-stone-500 mt-0.5 dark:text-stone-400">{t("subscriptions.description")}</p>
        </div>
      </div>

      <SubscriptionManager />

      {/* Reset History */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-stone-700 uppercase tracking-wide dark:text-stone-200">
          {t("subscriptions.resetHistory")}
        </h2>
        {allResets.length === 0 ? (
          <p className="text-sm text-stone-500 dark:text-stone-400 text-center py-6 border border-dashed border-stone-200 rounded-xl dark:border-stone-700">
            {t("subscriptions.noResets")}
          </p>
        ) : (
          <div className="rounded-xl border border-stone-200 bg-white shadow-sm overflow-hidden dark:border-stone-700 dark:bg-stone-800">
            <table className="table-cards w-full text-sm">
              <thead className="bg-stone-50 border-b border-stone-200 dark:bg-stone-800/60 dark:border-stone-700">
                <tr>
                  <th className="px-4 py-3 text-left font-medium text-stone-600 dark:text-stone-300">{t("subscriptions.columns.resetAt")}</th>
                  <th className="px-4 py-3 text-left font-medium text-stone-600 dark:text-stone-300">{t("subscriptions.columns.resetBy")}</th>
                  <th className="px-4 py-3 text-left font-medium text-stone-600 dark:text-stone-300">{t("subscriptions.columns.plan")}</th>
                  <th className="px-4 py-3 text-right font-medium text-stone-600 dark:text-stone-300">
                    {t("subscriptions.columns.quotaAtReset")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-700">
                {allResets.map((entry, i) => (
                  <tr key={`${entry.subscriptionId}-${i}`} className="hover:bg-stone-50 dark:hover:bg-stone-700">
                    <td data-label={t("subscriptions.columns.resetAt")} className="px-4 py-3 text-stone-600 dark:text-stone-300">
                      {show.moment(entry.reset_at)}
                    </td>
                    <td data-label={t("subscriptions.columns.resetBy")} className="px-4 py-3 text-stone-700 font-mono text-xs dark:text-stone-200">
                      {entry.reset_by}
                    </td>
                    <td data-label={t("subscriptions.columns.plan")} className="px-4 py-3">
                      <span className="rounded-full bg-teal-100 text-teal-700 px-2.5 py-0.5 text-xs font-medium dark:bg-teal-900/40 dark:text-teal-300">
                        {entry.plan}
                      </span>
                    </td>
                    <td data-label={t("subscriptions.columns.quotaAtReset")} className="px-4 py-3 text-right text-stone-700 font-medium dark:text-stone-200">
                      {entry.quota_at_reset.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
