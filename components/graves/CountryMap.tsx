"use client";

import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { CountryVisits } from "@/lib/graves/country";

const CountryMapView = dynamic(() => import("./CountryMapView"), { ssr: false });

/** How many visits each province had, on a map and as a list. */
export default function CountryMap({ visits }: { visits: CountryVisits }) {
  const t = useTranslations("graveCare");
  const [chosen, setChosen] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-4 md:h-[calc(100dvh-15rem)] md:min-h-96 md:flex-row">
      <div className="h-[55dvh] overflow-hidden rounded-3xl border border-stone-200 md:h-auto md:flex-1 dark:border-stone-700">
        <CountryMapView provinces={visits.provinces} chosen={chosen} onChoose={setChosen} />
      </div>
      <aside className="flex max-h-96 flex-col overflow-hidden rounded-3xl border border-stone-200 bg-white md:max-h-none md:w-72 md:shrink-0 dark:border-stone-700 dark:bg-stone-900">
        <div className="border-b border-stone-100 px-4 py-3 text-sm dark:border-stone-800">
          <p className="font-semibold text-stone-800 dark:text-stone-100">{visits.total ? t("countryTotal", { count: visits.total }) : t("countryEmpty")}</p>
          {visits.total > 0 && <p className="text-xs text-stone-600 dark:text-stone-300">{t("countryRecent", { count: visits.recent })}</p>}
        </div>
        <div className="flex-1 overflow-y-auto">
          {visits.provinces.map(({ name, total, recent }) => (
            <button
              key={name}
              type="button"
              onClick={() => setChosen(name)}
              aria-pressed={name === chosen}
              className={`flex min-h-12 w-full items-center justify-between gap-3 px-4 py-1.5 text-left text-sm ${
                name === chosen ? "bg-teal-50 text-teal-800 dark:bg-teal-900/40 dark:text-teal-200" : "text-stone-700 hover:bg-stone-50 dark:text-stone-200 dark:hover:bg-stone-800"
              }`}
            >
              <span>
                <span className="block font-medium">{name}</span>
                <span className="block text-xs text-stone-600 dark:text-stone-300">{t("countryRecent", { count: recent })}</span>
              </span>
              <span className="font-semibold tabular-nums">{total}</span>
            </button>
          ))}
          {visits.unknown > 0 && (
            <p className="flex min-h-12 items-center justify-between px-4 text-sm text-stone-600 dark:text-stone-300">
              {t("countryUnknown")} <span className="font-semibold tabular-nums">{visits.unknown}</span>
            </p>
          )}
        </div>
      </aside>
    </div>
  );
}
