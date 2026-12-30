import PageFrame, { PageSection } from "@/components/PageFrame";
import BankTransfer from "@/components/pay/BankTransfer";
import Orders from "@/components/pay/Orders";
import ReferralLink from "@/components/pay/ReferralLink";
import { CheckCircle, Crown, WarningCircle } from "@phosphor-icons/react/ssr";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import UpgradeProButton from "@/components/UpgradeProButton";
import { getDb } from "@/lib/db";
import { getDates } from "@/lib/display";
import { getReceiverSetting } from "@/lib/payment/transfers";
import { getVnpayConfig, isVnpayConfigured } from "@/lib/payment/vnpay";
import type { ShownOrder } from "@/lib/payment/orders";
import { getPlan } from "@/lib/plan";
import { FREE_LIMITS } from "@/lib/plan/limits";
import { broughtBy, referralCodeOf } from "@/lib/referral";
import { getActiveFamilyId, getFamilyPermissions } from "@/utils/auth/family-access";
import { getUser } from "@/utils/auth/queries";
import { getSiteUrl } from "@/utils/siteUrl";
import Link from "next/link";

type Order = ShownOrder & { created_by: string | null; said_at: string | null };

/** The family named in the address by its slug or id (the gateway sends payers back to it), or the active one. */
async function resolveFamilyId(slug?: string) {
  if (slug) {
    const { data } = await getDb().from("families").select("id").eq(/^[0-9a-f-]{36}$/.test(slug) ? "id" : "slug", slug).maybeSingle();
    const id = (data as { id: string } | null)?.id;
    if (id && (await getFamilyPermissions(id)).canView) return id;
  }
  return getActiveFamilyId();
}

export default async function PlanPage({
  searchParams,
}: {
  searchParams: Promise<{ family?: string; payment?: string }>;
}) {
  const { family: slug, payment } = await searchParams;
  const familyId = await resolveFamilyId(typeof slug === "string" ? slug : undefined);
  const user = await getUser();
  if (!familyId || !user) redirect("/families");

  const db = getDb(familyId);
  const [t, p, dates, { isAdmin }, plan, family, members, orders, receiver, code, brought] = await Promise.all([
    getTranslations("pricing"),
    getTranslations("payments"),
    getDates(),
    getFamilyPermissions(familyId),
    getPlan(familyId),
    getDb().from("families").select("name").eq("id", familyId).maybeSingle(),
    db.from("persons").select("id", { count: "exact", head: true }).execute(),
    db
      .from("payment_orders")
      .select("id, provider, amount, currency, status, created_at, created_by, said_at")
      .order("created_at", { ascending: false })
      .limit(20)
      .execute(),
    getReceiverSetting(),
    referralCodeOf(user.id),
    broughtBy(user.id),
  ]);
  // Someone who only looked at the code did not order anything.
  const rows = ((orders.data ?? []) as Order[]).filter((order) => order.provider !== "bank" || order.status !== "pending" || order.said_at);
  const waiting = rows.some((order) => order.provider === "bank" && order.status === "pending" && order.created_by === user.id);
  const byCard = isVnpayConfigured(getVnpayConfig());
  const isPro = plan.tier === "pro";

  return (
    <PageFrame width="reading" title={t("plan.title")} description={(family.data as { name: string } | null)?.name}>

      {payment === "paid" && (
        <p role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
          <CheckCircle weight="duotone" className="size-5 shrink-0" />
          {t("plan.paid")}
        </p>
      )}
      {payment === "failed" && (
        <p role="alert" className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-800 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200">
          <WarningCircle weight="duotone" className="size-5 shrink-0" />
          {t("plan.failed")}
        </p>
      )}

      <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm dark:border-stone-700 dark:bg-stone-800">
        <div className="flex items-center gap-3">
          <span className="rounded-xl bg-amber-100 p-2 text-amber-700 dark:bg-amber-800/40 dark:text-amber-300">
            <Crown weight="duotone" className="size-6" />
          </span>
          <div>
            <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">
              {isPro ? t("proTitle") : t("freeTitle")}
            </h2>
            <p className="text-sm text-stone-600 dark:text-stone-300">
              {!isPro
                ? t("plan.freeUsage", { count: members.count ?? 0, max: FREE_LIMITS.maxMembers })
                : plan.expiresAt
                  ? t("plan.until", { date: dates.day(plan.expiresAt) })
                  : t("plan.noEnd")}
            </p>
          </div>
        </div>
        {(!isPro || plan.expiresAt) && (
          <div className="mt-5 space-y-3">
            {byCard && <UpgradeProButton familyId={familyId} renew={isPro} className="bg-amber-500 hover:bg-amber-600 text-stone-950" />}
            {waiting ? (
              <p role="status" className="rounded-xl bg-amber-50 p-4 text-base font-medium text-amber-900 dark:bg-amber-950 dark:text-amber-100">{p("waitingForUs")}</p>
            ) : (
              receiver?.bankAccount && <BankTransfer receiver={receiver} wanted={{ familyId }} label={p("byTransfer")} />
            )}
            {!byCard && !receiver?.bankAccount && <p className="text-base text-stone-700 dark:text-stone-200">{t("upgrade.notConfigured")}</p>}
            {receiver?.contact && <p className="text-base text-stone-700 dark:text-stone-200">{p("askAt", { contact: receiver.contact })}</p>}
            <p className="text-sm text-stone-600 dark:text-stone-300">{t("plan.note")}</p>
          </div>
        )}
      </section>

      {(isAdmin || rows.some((order) => order.created_by === user.id)) && (
        <PageSection title={t("plan.history")}>
          {rows.length === 0 ? (
            <p className="text-base text-stone-600 dark:text-stone-300">{t("plan.noOrders")}</p>
          ) : (
            <Orders orders={rows.filter((order) => isAdmin || order.created_by === user.id)} />
          )}
        </PageSection>
      )}

      <PageSection title={p("referralTitle")} description={p("referralHint")}>
        <ReferralLink url={`${getSiteUrl()}/gioi-thieu/${code}`} brought={brought} />
      </PageSection>

      {receiver?.bankAccount && (
        <PageSection title={p("supportTitle")} description={p("supportHint")}>
          <Link href="/ung-ho" className="btn min-h-11">
            {p("supportOpen")}
          </Link>
        </PageSection>
      )}
    </PageFrame>
  );
}
