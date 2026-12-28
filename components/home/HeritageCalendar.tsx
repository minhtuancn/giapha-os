"use client";

import { Warning } from "@phosphor-icons/react/ssr";
import { useState } from "react";
import { getActivities } from "@/lib/calendar/dayRules";
import { useTranslations } from "next-intl";

export default function HeritageCalendar() {
  // Initialize lazily so we don't need a setState-in-effect.
  // Re-computation is acceptable: getActivities is pure and cheap.
  const [today] = useState<ReturnType<typeof getActivities>>(() => getActivities(new Date()));
  const t = useTranslations("calendarTools.heritage");

  if (!today) return <div className="h-48 animate-pulse bg-stone-100 dark:bg-stone-800 rounded-2xl" />;

  return (
    <div className="bg-gradient-to-br from-amber-50 to-orange-50 dark:from-stone-900 dark:to-stone-800 border border-amber-200 dark:border-stone-700 rounded-2xl p-6 shadow-sm">
      <div className="text-center mb-6">
        <h2 className="text-xl font-bold text-amber-900 dark:text-amber-500 mb-1">
          {today.solar.weekDay}, {today.solar.day}/{today.solar.month}/{today.solar.year}
        </h2>
        <p className="text-amber-700 dark:text-amber-600 font-medium text-lg">
          {t("lunarDate", { day: today.lunar.day, month: today.lunar.month, year: String(today.lunar.year) })}
        </p>
        <p className="text-amber-600/80 dark:text-amber-600/60 text-sm mt-1">
          {t("canChiDate", { day: today.canChi.day, month: today.canChi.month, year: today.canChi.year })}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white/60 dark:bg-stone-800/60 p-4 rounded-xl">
          <h3 className="font-bold text-emerald-700 dark:text-emerald-500 mb-2 flex items-center gap-2">⭐ {t("good", { truc: today.truc })}</h3>
          <ul className="list-disc list-inside text-sm text-stone-700 dark:text-stone-300 ml-2 space-y-1">
            {today.goodActivities.length > 0 ? (
              today.goodActivities.map(a => <li key={a}>{a}</li>)
            ) : (
              <li className="italic text-stone-500 dark:text-stone-400">{t("ordinary")}</li>
            )}
          </ul>
        </div>
        <div className="bg-white/60 dark:bg-stone-800/60 p-4 rounded-xl">
          <h3 className="font-bold text-rose-700 dark:text-rose-500 mb-2 flex items-center gap-2"><Warning weight="duotone" className="size-5" /> {t("avoid")}</h3>
          <ul className="list-disc list-inside text-sm text-stone-700 dark:text-stone-300 ml-2 space-y-1">
            {today.badActivities.length > 0 ? (
              today.badActivities.map(a => <li key={a}>{a}</li>)
            ) : (
              <li className="italic text-stone-500 dark:text-stone-400">{t("nothingToAvoid")}</li>
            )}
          </ul>
        </div>
      </div>
    </div>
  );
}
