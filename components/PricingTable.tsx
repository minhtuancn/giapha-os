import Link from "next/link";
import { CheckCircle, X } from "@phosphor-icons/react/ssr";
import { useTranslations } from "next-intl";
import UpgradeProButton from "@/components/UpgradeProButton";
import { PRO_PRICE_VND } from "@/lib/plan/limits";

export function StartFreeLabel() {
  const t = useTranslations("pricing");
  return <>{t("startFree")}</>;
}

function PricingTable() {
  const t = useTranslations("pricing");
  const freeFeatures = [
    { key: "freeGen", included: true },
    { key: "freeMembers", included: true },
    { key: "freeAvatar", included: true },
    { key: "freeTree", included: true },
    { key: "freeStats", included: true },
    { key: "freeDarkI18n", included: true },
    { key: "proAI", included: false },
    { key: "proBot", included: false },
    { key: "proExport", included: false },
    { key: "proGallery", included: false },
  ] as const;

  const proFeatures = [
    { key: "proUnlimitedGen" },
    { key: "proUnlimitedMembers" },
    { key: "proAI" },
    { key: "proBot" },
    { key: "proExport" },
    { key: "proGallery" },
    { key: "proPriority" },
  ] as const;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 max-w-3xl mx-auto">
      {/* Free Card */}
      <div className="relative bg-white dark:bg-stone-800 rounded-2xl border-2 border-teal-400 dark:border-teal-500 p-6 flex flex-col shadow-sm">
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-teal-600 text-white text-xs font-bold px-3 py-1 rounded-full">
          {t("popular")}
        </span>
        <h3 className="text-xl font-serif font-bold text-stone-900 dark:text-stone-100 mb-1">
          {t("freeTitle")}
        </h3>
        <p className="text-3xl font-bold text-stone-900 dark:text-stone-100 mb-1">
          0 <span className="text-base font-normal text-stone-500 dark:text-stone-400">VND</span>
        </p>
        <p className="text-sm text-stone-500 dark:text-stone-400 mb-6">{t("forever")}</p>

        <ul className="space-y-3 flex-1">
          {freeFeatures.map((f) => (
            <li key={f.key} className="flex items-start gap-2 text-sm">
              {f.included ? (
                <CheckCircle weight="duotone" className="size-4 text-emerald-500 mt-0.5 shrink-0" />
              ) : (
                <X className="size-4 text-stone-300 dark:text-stone-600 mt-0.5 shrink-0" />
              )}
              <span
                className={
                  f.included
                    ? "text-stone-700 dark:text-stone-300"
                    : "text-stone-500 dark:text-stone-500"
                }
              >
                {t(f.key)}
              </span>
            </li>
          ))}
        </ul>

        <Link
          href="/login"
          className="mt-6 inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-stone-950 font-semibold text-sm transition-all shadow-sm hover:-translate-y-0.5"
        >
          <StartFreeLabel />
        </Link>
      </div>

      {/* Pro Card */}
      <div className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 p-6 flex flex-col shadow-sm">
        <h3 className="text-xl font-serif font-bold text-stone-900 dark:text-stone-100 mb-1">
          {t("proTitle")}
        </h3>
        <p className="text-3xl font-bold text-stone-900 dark:text-stone-100 mb-1">
          {PRO_PRICE_VND.toLocaleString("vi-VN")} <span className="text-base font-normal text-stone-500 dark:text-stone-400">VND</span>
        </p>
        <p className="text-sm text-stone-500 dark:text-stone-400 mb-6">{t("perYear")}</p>

        <ul className="space-y-3 flex-1">
          {proFeatures.map((f) => (
            <li key={f.key} className="flex items-start gap-2 text-sm">
              <CheckCircle weight="duotone" className="size-4 text-emerald-500 mt-0.5 shrink-0" />
              <span className="text-stone-700 dark:text-stone-300">{t(f.key)}</span>
            </li>
          ))}
        </ul>

        <UpgradeProButton className="mt-6 bg-amber-500 hover:bg-amber-600 text-stone-950" />
      </div>
    </div>
  );
}

export default PricingTable;
