import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { Decide, PlanEnd } from "@/components/admin/PaymentButtons";
import ReceiverForm from "@/components/admin/ReceiverForm";
import PageFrame, { PageSection } from "@/components/PageFrame";
import { Columns } from "@/components/stats/Chart";
import { getDates } from "@/lib/display";
import { paymentOverview } from "@/lib/payment/overview";
import { getReceiverSetting } from "@/lib/payment/transfers";
import { getIsSuperAdmin } from "@/utils/auth/queries";
import { money } from "@/utils/money";

export const dynamic = "force-dynamic";

const SHOWN = 100;
const STATES = ["all", "paid", "pending", "failed"] as const;
const SOFT = "text-base text-stone-600 dark:text-stone-300";
const STRONG = "font-semibold text-stone-900 dark:text-stone-100";

/** Money of the site: what came in, what waits, who has Pro and who brought whom. */
export default async function AdminPaymentsPage({ searchParams }: { searchParams: Promise<{ state?: string }> }) {
  if (!(await getIsSuperAdmin())) redirect("/dashboard");
  const [{ state }, t, dates, overview, receiver] = await Promise.all([searchParams, getTranslations("payments"), getDates(), paymentOverview(), getReceiverSetting()]);
  const { rows, waiting, income, referrers, pro } = overview;
  const shown = STATES.find((one) => one === state) ?? "all";
  const orders = shown === "all" ? rows : rows.filter(({ status }) => status === shown);
  const month = (key: string) => `${Number(key.slice(5))}/${key.slice(2, 4)}`;
  const tiles = [
    [t("thisMonth"), money(income.thisMonth)],
    [t("thisYear"), money(income.thisYear)],
    [t("waitingCount"), String(waiting.length)],
    [t("proCount"), String(pro.filter(({ ended }) => !ended).length)],
  ];
  return (
    <PageFrame
      title={t("adminTitle")}
      description={t("adminHint")}
      actions={
        <a href="/api/admin/payments" className="btn min-h-11">
          {t("download")}
        </a>
      }
    >
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map(([label, value]) => (
          <div key={label} className="card-base p-4">
            <dt className={SOFT}>{label}</dt>
            <dd className="mt-1 text-xl font-bold break-words text-stone-900 sm:text-2xl dark:text-stone-100">{value}</dd>
          </div>
        ))}
      </dl>

      <PageSection title={t("waitingTitle")} description={t("waitingHint")}>
        {waiting.length === 0 ? (
          <p className={SOFT}>{t("nothingWaits")}</p>
        ) : (
          <ul className="divide-y divide-stone-200 dark:divide-stone-700">
            {waiting.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div className="min-w-0">
                  <p className={STRONG}>
                    {money(row.amount, row.currency)} · {row.words}
                  </p>
                  <p className={SOFT}>
                    {[row.payer, row.family || t("forSupport"), dates.moment(row.saidAt!)].filter(Boolean).join(" · ")}
                  </p>
                  {row.note && <p className="text-base break-words text-stone-800 dark:text-stone-100">{row.note}</p>}
                </div>
                <Decide id={row.id} />
              </li>
            ))}
          </ul>
        )}
      </PageSection>

      <Columns
        title={t("incomeTitle")}
        note={t("incomeNote")}
        axis={t("month")}
        series={[t("forPro"), t("forSupport")]}
        columns={income.months.map(({ month: key, plans, support }) => ({ label: month(key), values: [plans / 1000, support / 1000] }))}
        stacked
      />

      <PageSection title={t("orders")}>
        <nav aria-label={t("orders")} className="mb-3 flex flex-wrap gap-2">
          {STATES.map((one) => (
            <Link
              key={one}
              href={one === "all" ? "/admin/subscriptions" : `/admin/subscriptions?state=${one}`}
              scroll={false}
              aria-current={one === shown ? "page" : undefined}
              className={`inline-flex min-h-11 items-center rounded-full border px-4 text-base font-semibold ${one === shown ? "border-teal-700 bg-teal-700 text-white" : "border-stone-300 text-stone-800 hover:bg-stone-100 dark:border-stone-600 dark:text-stone-100 dark:hover:bg-stone-700"}`}
            >
              {t(`states.${one}`)}
            </Link>
          ))}
        </nav>
        {orders.length === 0 ? (
          <p className={SOFT}>{t("noOrders")}</p>
        ) : (
          <ul className="divide-y divide-stone-200 dark:divide-stone-700">
            {orders.slice(0, SHOWN).map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
                <div className="min-w-0">
                  <p className={STRONG}>{[row.payer, row.family || t("forSupport")].filter(Boolean).join(" · ")}</p>
                  <p className={SOFT}>
                    {dates.moment(row.paidAt ?? row.at)} · {t(`providers.${row.provider}`)} · {row.words}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-right">
                    <span className={`block ${STRONG}`}>{money(row.amount, row.currency)}</span>
                    <span className="block text-sm text-stone-600 dark:text-stone-300">{t(`states.${row.status === "paid" || row.status === "failed" ? row.status : "pending"}`)}</span>
                  </span>
                  {row.status === "paid" && (
                    <Link href={`/dashboard/plan/receipt/${row.id}`} className="btn min-h-11">
                      {t("receipt")}
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        {orders.length > SHOWN && <p className={`mt-3 ${SOFT}`}>{t("moreInFile", { shown: SHOWN, count: orders.length })}</p>}
      </PageSection>

      <PageSection title={t("proTitle")} description={t("proHint")}>
        {pro.length === 0 ? (
          <p className={SOFT}>{t("noPro")}</p>
        ) : (
          <ul className="divide-y divide-stone-200 dark:divide-stone-700">
            {pro.map(({ familyId, name, until, ended }) => (
              <li key={familyId} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className={`break-words ${STRONG}`}>{name}</p>
                  <p className={ended ? "text-base text-rose-700 dark:text-rose-300" : SOFT}>{ended ? t("ended") : until ? t("until", { date: dates.day(until) }) : t("noEnd")}</p>
                </div>
                <PlanEnd key={until} familyId={familyId} name={name} until={until} />
              </li>
            ))}
          </ul>
        )}
        <Link href="/admin/families" className="btn mt-4 min-h-11">
          {t("givePro")}
        </Link>
      </PageSection>

      <PageSection title={t("referrers")} description={t("referrersHint")}>
        {referrers.length === 0 ? (
          <p className={SOFT}>{t("noReferrers")}</p>
        ) : (
          <ol className="divide-y divide-stone-200 dark:divide-stone-700">
            {referrers.slice(0, 50).map(({ id, name, people, families, paid }) => (
              <li key={id} className="flex flex-wrap items-baseline justify-between gap-x-4 py-3">
                <span className={`min-w-0 break-words ${STRONG}`}>{name || t("nameless")}</span>
                <span className={SOFT}>{t("broughtFacts", { people, families, paid: money(paid) })}</span>
              </li>
            ))}
          </ol>
        )}
      </PageSection>

      <PageSection id="receiver" title={t("receiverTitle")} description={t("receiverHint")}>
        <ReceiverForm receiver={receiver} />
      </PageSection>
    </PageFrame>
  );
}
