"use client";

import { ArrowsOutSimple, Broom, Flame, MapPin, NavigationArrow, Scroll, X } from "@phosphor-icons/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useMemo, useState, useTransition } from "react";
import { lightIncense, recordGraveCare } from "@/app/actions/graves";
import SceneFrame, { SceneLoading } from "@/components/three/SceneFrame";
import { useTheme } from "@/components/ThemeProvider";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { directionsUrl, formatDay } from "@/lib/graves/format";
import { groupByCemetery, type GraveSummary } from "@/lib/graves/overview";
import type { PlacedTomb } from "@/lib/graves/cemetery";
import { sharedTombs, tombOf } from "@/lib/graves/tomb";

const CemeteryScene = dynamic(() => import("./scene/CemeteryScene"), { ssr: false, loading: SceneLoading });

interface Cemetery3DProps {
  graves: GraveSummary[];
  canEdit: boolean;
  initialGraveId?: string;
}

export default function Cemetery3D({ graves, canEdit, initialGraveId }: Cemetery3DProps) {
  const t = useTranslations("graveCare");
  const router = useRouter();
  const { theme } = useTheme();
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const groups = useMemo(() => groupByCemetery(graves), [graves]);
  const [groupIndex, setGroupIndex] = useState(() =>
    Math.max(0, groups.findIndex((group) => group.graves.some(({ id }) => id === initialGraveId))),
  );
  const [selectedId, setSelectedId] = useState<string | null>(initialGraveId ?? null);
  const [litIds, setLitIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const group = groups[groupIndex] ?? groups[0];
  const title = group?.cemetery ?? t("unnamedCemetery");

  /** A couple with a record each lies in one tomb: which one shows them. */
  const hosts = useMemo(() => sharedTombs(group?.graves ?? []), [group]);
  const tombs = useMemo<PlacedTomb[]>(() => {
    const list = group?.graves ?? [];
    const founders = Math.min(...list.map(({ generation }) => generation ?? 99));
    const burning = new Set(list.filter(({ id, incenseBurning }) => incenseBurning || litIds.includes(id)).map(({ id }) => hosts.get(id)));
    return list
      .filter(({ id }) => hosts.get(id) === id)
      .map((grave) => ({
        ...tombOf(grave, t),
        row: grave.generation ?? 99,
        order: grave.order,
        line: grave.line,
        roof: !grave.styleChosen && founders < 99 && grave.generation === founders,
        burning: burning.has(grave.id),
      }));
  }, [group, hosts, litIds, t]);

  const selected = group?.graves.find(({ id }) => id === selectedId);

  const run = (action: () => ReturnType<typeof lightIncense>, done?: () => void) =>
    startTransition(async () => {
      setError(null);
      const result = await action().catch(() => ({ ok: false }) as const);
      if (!result.ok) return setError(t("actionFailed"));
      done?.();
      router.refresh();
    });

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <div className="relative flex flex-col gap-3 lg:flex-1">
        <div className="relative h-[52dvh] min-h-80 overflow-hidden rounded-3xl border border-stone-200 bg-stone-200 shadow-sm sm:h-[calc(100dvh-15rem)] sm:min-h-[28rem] dark:border-stone-700 dark:bg-stone-900">
        <SceneFrame>
          <CemeteryScene
            key={title}
            title={title}
            tombs={tombs}
            selectedId={(selectedId && hosts.get(selectedId)) ?? null}
            onSelect={setSelectedId}
            night={theme === "dark"}
            reducedMotion={reducedMotion}
          />
        </SceneFrame>
          {!selected && (
          <p className="pointer-events-none absolute inset-x-0 bottom-3 mx-auto flex w-fit max-w-[92%] items-center gap-2 rounded-full bg-stone-900/70 px-4 py-2 text-center text-xs text-white">
            <ArrowsOutSimple className="size-4 shrink-0" aria-hidden="true" />
            {t("sceneHint")}
          </p>
          )}
        </div>

        {selected && (
          <section
            aria-live="polite"
            className="rounded-2xl border border-stone-200 bg-white p-4 sm:absolute sm:bottom-3 sm:right-3 sm:w-96 sm:border-0 sm:bg-white/95 sm:shadow-xl sm:backdrop-blur dark:border-stone-700 dark:bg-stone-900 sm:dark:bg-stone-900/95 dark:sm:bg-stone-800/95"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="truncate font-serif text-lg font-bold text-stone-900 dark:text-stone-100">{selected.name}</h2>
                <p className="text-sm text-stone-500 dark:text-stone-400">
                  {selected.prepared
                    ? t("preparedGrave")
                    : selected.anniversary
                      ? t("anniversaryIn", { date: selected.anniversary.label, days: selected.anniversary.daysUntil })
                      : t("anniversaryUnknown")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label={t("showAll")}
                className="-mr-1 -mt-1 inline-flex size-10 shrink-0 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800 dark:text-stone-400"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
            {selected.inscription && (
              <p className="mt-2 line-clamp-2 font-serif text-sm italic text-stone-600 dark:text-stone-300">{selected.inscription}</p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {!selected.prepared && (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => run(() => lightIncense(selected.id), () => setLitIds((ids) => [...ids, selected.id]))}
                  className="btn-primary min-h-11 gap-1.5 disabled:opacity-60"
                >
                  <Flame weight="fill" className="size-4" aria-hidden="true" />
                  {t("lightIncense")}
                </button>
              )}
              {canEdit && (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => run(() => recordGraveCare(selected.id))}
                  className="btn min-h-11 disabled:opacity-60"
                >
                  <Broom weight="duotone" className="size-4" aria-hidden="true" />
                  {t("recordCare")}
                </button>
              )}
              <Link href={`/dashboard/graves/${selected.id}`} className="btn min-h-11">
                <Scroll weight="duotone" className="size-4" aria-hidden="true" />
                {t("openRecord")}
              </Link>
              {selected.lat != null && selected.lng != null && (
                <a href={directionsUrl(selected.lat, selected.lng)} target="_blank" rel="noopener noreferrer" className="btn min-h-11">
                  <NavigationArrow weight="duotone" className="size-4" aria-hidden="true" />
                  {t("directions")}
                </a>
              )}
            </div>
            <p className="mt-2 text-xs text-stone-500 dark:text-stone-400">
              {selected.lastCare ? t("lastCare", { date: formatDay(selected.lastCare) }) : t("neverCared")}
            </p>
            {error && <p role="alert" className="mt-2 text-sm text-rose-600 dark:text-rose-400">{error}</p>}
          </section>
        )}
      </div>

      <aside className="flex flex-col gap-3 lg:w-72 lg:shrink-0">
        {groups.length > 1 && (
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-stone-500 dark:text-stone-400">{t("cemetery")}</span>
            <select
              value={groupIndex}
              onChange={(event) => {
                setGroupIndex(Number(event.target.value));
                setSelectedId(null);
              }}
              className="input-base w-full"
            >
              {groups.map(({ cemetery, graves: list }, index) => (
                <option key={cemetery ?? ""} value={index}>
                  {cemetery ?? t("unnamedCemetery")} ({list.length})
                </option>
              ))}
            </select>
          </label>
        )}
        <ul className="max-h-80 divide-y divide-stone-100 overflow-y-auto rounded-2xl border border-stone-200 bg-white lg:max-h-[calc(100dvh-24rem)] dark:divide-stone-800 dark:border-stone-700 dark:bg-stone-900">
          {group?.graves.map((grave) => (
            <li key={grave.id}>
              <button
                type="button"
                onClick={() => setSelectedId(grave.id)}
                aria-pressed={grave.id === selectedId}
                className={`flex min-h-12 w-full items-center gap-3 px-4 py-2 text-left text-sm transition-colors ${
                  grave.id === selectedId
                    ? "bg-teal-50 text-teal-800 dark:bg-teal-900/40 dark:text-teal-200"
                    : "text-stone-700 hover:bg-stone-50 dark:text-stone-200 dark:hover:bg-stone-800"
                }`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{grave.name}</span>
                  {grave.generation && (
                    <span className="block text-xs text-stone-500 dark:text-stone-400">{t("generation", { number: grave.generation })}</span>
                  )}
                </span>
                {(grave.incenseBurning || litIds.includes(grave.id)) && (
                  <Flame weight="fill" className="size-4 shrink-0 text-amber-500" aria-label={t("incenseBurning")} />
                )}
              </button>
            </li>
          ))}
        </ul>
        <p className="flex gap-2 text-xs text-stone-500 dark:text-stone-400">
          <MapPin weight="duotone" className="size-4 shrink-0" aria-hidden="true" />
          {t("layoutNote")}
        </p>
      </aside>
    </div>
  );
}
