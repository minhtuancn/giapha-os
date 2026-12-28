"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { groupByCemetery, type CemeterySummary, type GraveSummary } from "@/lib/graves/overview";

export type LocatedGrave = GraveSummary & { lat: number; lng: number };

const CemeteryMapView = dynamic(() => import("./CemeteryMapView"), { ssr: false });

/** Graves with coordinates on a map; choosing one in the list moves the map to it. */
export default function CemeteryMap({ graves, cemeteries, initialGraveId }: { graves: GraveSummary[]; cemeteries: CemeterySummary[]; initialGraveId?: string }) {
  const t = useTranslations("graves");
  const tCare = useTranslations("graveCare");
  const located = useMemo(() => graves.filter((grave): grave is LocatedGrave => grave.lat != null && grave.lng != null), [graves]);
  const missing = graves.length - located.length;
  const [selectedId, setSelectedId] = useState(initialGraveId ?? null);

  return (
    <div className="flex flex-col gap-4 md:h-[calc(100dvh-15rem)] md:min-h-96 md:flex-row">
      <div className="h-[55dvh] overflow-hidden rounded-3xl border border-stone-200 md:h-auto md:flex-1 dark:border-stone-700">
        <CemeteryMapView graves={located} cemeteries={cemeteries} selectedId={selectedId} onSelect={setSelectedId} />
      </div>
      <aside className="flex max-h-96 flex-col overflow-hidden rounded-3xl border border-stone-200 bg-white md:max-h-none md:w-72 md:shrink-0 dark:border-stone-700 dark:bg-stone-900">
        <div className="border-b border-stone-100 px-4 py-3 text-sm dark:border-stone-800">
          <p className="font-semibold text-stone-800 dark:text-stone-100">{t("gpsGraveCount", { count: located.length })}</p>
          {missing > 0 && (
            <Link href="/dashboard/graves" className="text-xs text-teal-700 hover:underline dark:text-teal-300">
              {tCare("missingLocation", { count: missing })}
            </Link>
          )}
        </div>
        <div className="flex-1 overflow-y-auto">
          {located.length === 0 && <p className="p-6 text-center text-sm text-stone-500 dark:text-stone-400">{t("noGpsGraves")} {t("gpsEntryHint")}</p>}
          {groupByCemetery(located).map(({ cemetery, graves: list }) => (
            <section key={cemetery ?? ""}>
              <h2 className="sticky top-0 bg-stone-50 px-4 py-2 text-xs font-semibold text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                {cemetery ?? t("unknownCemetery")} ({list.length})
              </h2>
              {list.map((grave) => (
                <button
                  key={grave.id}
                  type="button"
                  onClick={() => setSelectedId(grave.id)}
                  aria-pressed={grave.id === selectedId}
                  className={`flex min-h-12 w-full flex-col justify-center px-4 py-1.5 text-left text-sm ${
                    grave.id === selectedId ? "bg-teal-50 text-teal-800 dark:bg-teal-900/40 dark:text-teal-200" : "text-stone-700 hover:bg-stone-50 dark:text-stone-200 dark:hover:bg-stone-800"
                  }`}
                >
                  <span className="font-medium">{grave.name}</span>
                  {grave.deathYear && <span className="text-xs text-stone-500 dark:text-stone-400">{t("deathYear", { year: grave.deathYear })}</span>}
                </button>
              ))}
            </section>
          ))}
        </div>
      </aside>
    </div>
  );
}
