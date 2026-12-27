import { CheckCircle, Crown, WarningCircle } from "@phosphor-icons/react/ssr";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import UpgradeProButton from "@/components/UpgradeProButton";
import { getDb } from "@/lib/db";
import { getPlan } from "@/lib/plan";
import { FREE_LIMITS } from "@/lib/plan/limits";
import { getActiveFamilyId, getFamilyPermissions } from "@/utils/auth/family-access";

interface Order {
  id: string;
  provider: string;
  amount: number;
  currency: string;
  status: string;
  created_at: string;
}

const PROVIDERS: Record<string, string> = { vnpay: "VNPay", alipay: "Alipay", wechat: "WeChat Pay" };

/** The family named in the address (the gateway sends payers back to it), or the active one. */
async function resolveFamilyId(slug?: string) {
  if (slug) {
    const { data } = await getDb().from("families").select("id").eq("slug", slug).maybeSingle();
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
  if (!familyId) redirect("/families");

  const db = getDb(familyId);
  const [t, locale, { isAdmin }, plan, family, members, orders] = await Promise.all([
    getTranslations("pricing"),
    getLocale(),
    getFamilyPermissions(familyId),
    getPlan(familyId),
    getDb().from("families").select("name").eq("id", familyId).maybeSingle(),
    db.from("persons").select("id", { count: "exact", head: true }).execute(),
    db
      .from("payment_orders")
      .select("id, provider, amount, currency, status, created_at")
      .order("created_at", { ascending: false })
      .limit(20)
      .execute(),
  ]);
  const date = (value: string) =>
    new Date(value).toLocaleDateString(locale, { dateStyle: "long", timeZone: "Asia/Ho_Chi_Minh" });
  const money = ({ amount, currency }: Order) =>
    new Intl.NumberFormat(locale, { style: "currency", currency }).format(currency === "CNY" ? amount / 100 : amount);
  const isPro = plan.tier === "pro";

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-8 sm:px-6">
      <div>
        <h1 className="font-serif text-2xl font-bold text-stone-900 dark:text-stone-100">{t("plan.title")}</h1>
        <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
          {(family.data as { name: string } | null)?.name}
        </p>
      </div>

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
                  ? t("plan.until", { date: date(plan.expiresAt) })
                  : t("plan.noEnd")}
            </p>
          </div>
        </div>
        {(!isPro || plan.expiresAt) && (
          <div className="mt-5">
            <UpgradeProButton familyId={familyId} renew={isPro} className="bg-amber-500 hover:bg-amber-600 text-stone-950" />
            <p className="mt-2 text-xs text-stone-500 dark:text-stone-400">{t("plan.note")}</p>
          </div>
        )}
      </section>

      {isAdmin && (
        <section>
          <h2 className="mb-3 font-serif text-lg font-bold text-stone-900 dark:text-stone-100">{t("plan.history")}</h2>
          {(orders.data ?? []).length === 0 ? (
            <p className="rounded-xl border border-dashed border-stone-300 p-6 text-center text-sm text-stone-500 dark:border-stone-600 dark:text-stone-400">
              {t("plan.noOrders")}
            </p>
          ) : (
            <ul className="divide-y divide-stone-200 rounded-2xl border border-stone-200 bg-white dark:divide-stone-700 dark:border-stone-700 dark:bg-stone-800">
              {(orders.data as Order[]).map((order) => (
                <li key={order.id} className="flex items-center justify-between gap-4 px-5 py-3 text-sm">
                  <span className="text-stone-700 dark:text-stone-200">
                    {date(order.created_at)} · {PROVIDERS[order.provider] ?? order.provider}
                  </span>
                  <span className="text-right">
                    <span className="block font-semibold text-stone-900 dark:text-stone-100">{money(order)}</span>
                    <span className="text-xs text-stone-500 dark:text-stone-400">
                      {t(`plan.status.${order.status === "paid" || order.status === "failed" ? order.status : "pending"}`)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
