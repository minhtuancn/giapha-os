"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { groupByCemetery, type CemeterySummary, type GraveSummary, type RecentVisit } from "@/lib/graves/overview";
import { COLORS } from "./colors";
import RecentVisits from "./RecentVisits";

const COLOR_BY = ["care", "cemetery", "generation", "line"] as const;
type ColorBy = (typeof COLOR_BY)[number];
const [DUE, CARED, UNKNOWN] = ["#d97706", "#0d9488", "#78716c"];
const colorOfCare = ({ careDue }: GraveSummary) => (careDue ? DUE : CARED);

export type LocatedGrave = GraveSummary & { lat: number; lng: number };

const CemeteryMapView = dynamic(() => import("./CemeteryMapView"), { ssr: false });

/** Graves with coordinates on a map; choosing one in the list moves the map to it. */
interface CemeteryMapProps {
  graves: GraveSummary[];
  cemeteries: CemeterySummary[];
  recent: RecentVisit[];
  /** How many of the family are in the 3D scene of a cemetery now. */
  visiting: Record<string, number>;
  initialGraveId?: string;
}

export default function CemeteryMap({ graves, cemeteries, recent, visiting, initialGraveId }: CemeteryMapProps) {
  const t = useTranslations("graves");
  const tCare = useTranslations("graveCare");
  const located = useMemo(() => graves.filter((grave): grave is LocatedGrave => grave.lat != null && grave.lng != null), [graves]);
  const tDrawing = useTranslations("mapDrawing");
  const missing = graves.length - located.length;
  const visits = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const { cemeteryId, tributes } of graves) if (cemeteryId) counts[cemeteryId] = (counts[cemeteryId] ?? 0) + tributes;
    return counts;
  }, [graves]);
  const [colorBy, setColorBy] = useState<ColorBy>("care");
  const { colorOf, legend } = useMemo(() => {
    if (colorBy === "care")
      return {
        colorOf: colorOfCare,
        legend: [{ key: "due", name: t("needsMaintenance"), color: DUE }, { key: "cared", name: tDrawing("colors.cared"), color: CARED }].filter(({ color }) => located.some((grave) => colorOfCare(grave) === color)),
      };
    const valueOf = (grave: GraveSummary) => (colorBy === "generation" ? grave.generation : colorBy === "line" ? (grave.line < 0 ? null : grave.line) : grave.cemetery);
    const values = [...new Set(located.map(valueOf))].filter((value) => value !== null).sort((a, b) => (typeof a === "number" && typeof b === "number" ? a - b : String(a).localeCompare(String(b), "vi")));
    const nameOf = (value: string | number) => (colorBy === "generation" ? tCare("generation", { number: value }) : colorBy === "line" ? tDrawing("colors.lineNumber", { number: Number(value) + 1 }) : String(value));
    const colorOfValue = (value: string | number | null) => (value === null ? UNKNOWN : COLORS[values.indexOf(value) % COLORS.length]);
    return {
      colorOf: (grave: GraveSummary) => colorOfValue(valueOf(grave)),
      legend: [
        ...values.map((value) => ({ key: String(value), name: nameOf(value), color: colorOfValue(value) })),
        ...(located.some((grave) => valueOf(grave) === null) ? [{ key: "", name: tDrawing("colors.unknown"), color: UNKNOWN }] : []),
      ],
    };
  }, [colorBy, located, t, tCare, tDrawing]);
  const [selectedId, setSelectedId] = useState(initialGraveId ?? null);
  /** A grave without coordinates of its own is shown by its cemetery. */
  const select = (id: string) => setSelectedId(located.some((grave) => grave.id === id) ? id : (graves.find((grave) => grave.id === id)?.cemeteryId ?? null));

  return (
    <div className="flex flex-col gap-4 md:h-[calc(100dvh-15rem)] md:min-h-96 md:flex-row">
      <div className="h-[55dvh] overflow-hidden rounded-3xl border border-stone-200 md:h-auto md:flex-1 dark:border-stone-700">
        <CemeteryMapView graves={located} cemeteries={cemeteries} visits={visits} visiting={visiting} selectedId={selectedId} onSelect={setSelectedId} colorOf={colorOf} />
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
          {located.length > 0 && (
            <div className="border-b border-stone-100 px-4 py-3 dark:border-stone-800">
              <label className="block text-sm font-semibold text-stone-700 dark:text-stone-200">
                {tDrawing("colors.label")}
                <select value={colorBy} onChange={(event) => setColorBy(event.target.value as ColorBy)} className="input-base mt-1 min-h-11 w-full text-base font-normal">
                  {COLOR_BY.map((one) => (
                    <option key={one} value={one}>
                      {tDrawing(`colors.${one}`)}
                    </option>
                  ))}
                </select>
              </label>
              <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm text-stone-700 dark:text-stone-200">
                {legend.map(({ key, name, color }) => (
                  <li key={key} className="flex min-w-0 items-center gap-1.5">
                    <span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
                    {name}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {recent.length > 0 && (
            <div className="border-b border-stone-100 px-4 pb-2 dark:border-stone-800">
              <RecentVisits open visits={recent.slice(0, 3)} graveName={(id) => graves.find((grave) => grave.id === id)?.name} onGrave={select} />
            </div>
          )}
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
                  {grave.tributes > 0 && <span className="text-xs text-stone-600 dark:text-stone-300">{tCare("tributeCount", { count: grave.tributes })}</span>}
                </button>
              ))}
            </section>
          ))}
        </div>
      </aside>
    </div>
  );
}
