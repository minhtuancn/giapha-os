"use client";

import { ArrowClockwise, ArrowCounterClockwise, ArrowsOutSimple, Broom, CaretLeft, CaretRight, Flame, MapPin, NavigationArrow, PersonSimpleWalk, Scroll, X } from "@phosphor-icons/react";
import SearchSelect from "@/components/SearchSelect";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { payRespects, recordGraveCare, turnTomb } from "@/app/actions/graves";
import type { Light } from "@/components/three/light";
import SceneFrame, { SceneLoading } from "@/components/three/SceneFrame";
import SceneTools from "@/components/three/SceneTools";
import { useTheme } from "@/components/ThemeProvider";
import { useFullView } from "@/hooks/useFullView";
import { type Pose, useVisitors } from "@/hooks/useVisitors";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import PersonPhoto from "@/components/PersonPhoto";
import { directionsUrl, formatDay } from "@/lib/graves/format";
import { type CemeterySummary, groupByCemetery, type GraveSummary, type RecentVisit } from "@/lib/graves/overview";
import { placeTombs, planInUse } from "@/lib/graves/cemetery";
import { MOST_TURN, readDesign } from "@/lib/graves/design";
import { planTombs } from "@/lib/graves/plan";
import { sharedTombs } from "@/lib/graves/tomb";
import VisitTogether from "./VisitTogether";
import WalkPad from "./WalkPad";
import type { CemeteryView } from "./scene/CemeteryScene";
import type { Step } from "./scene/Walk";

const CemeteryScene = dynamic(() => import("./scene/CemeteryScene"), { ssr: false, loading: SceneLoading });

/** Of a cemetery nobody manages here. */
const USUAL = readDesign(null);
/** How long the tour stays at a grave. */
const STAY_MS = 7000;

interface Cemetery3DProps {
  familyId: string;
  recent: RecentVisit[];
  graves: GraveSummary[];
  cemeteries: CemeterySummary[];
  canEdit: boolean;
  initialGraveId?: string;
  initialCemeteryId?: string;
}

/** Degrees at each press. */
const TURN_STEP = 5;

export default function Cemetery3D({ familyId, recent, graves, cemeteries, canEdit, initialGraveId, initialCemeteryId }: Cemetery3DProps) {
  const t = useTranslations("graveCare");
  const router = useRouter();
  const { theme } = useTheme();
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const groups = useMemo(() => groupByCemetery(graves), [graves]);
  const [groupIndex, setGroupIndex] = useState(() =>
    Math.max(0, groups.findIndex((group) => group.graves.some(({ id, cemeteryId }) => (initialGraveId ? id === initialGraveId : cemeteryId !== null && cemeteryId === initialCemeteryId)))),
  );
  const [selectedId, setSelectedId] = useState<string | null>(initialGraveId ?? null);
  const [view, setView] = useState<CemeteryView>("overview");
  const walking = view === "walk";
  const touring = view === "tour";
  const [chosenLight, setLight] = useState<Light | null>(null);
  const light = chosenLight ?? (theme === "dark" ? "night" : "day");
  const { full, toggle: toggleFull, fullClass } = useFullView();
  const steps = useRef(new Set<Step>());
  const [litIds, setLitIds] = useState<string[]>([]);
  const [turns, setTurns] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const group = groups[groupIndex] ?? groups[0];
  const cemetery = cemeteries.find(({ id }) => id === group?.graves[0]?.cemeteryId);
  const plots = useMemo(() => new Map(planTombs(group?.graves ?? []).map(({ id, plot }) => [id, plot])), [group]);
  const design = cemetery?.design ?? USUAL;
  const plan = planInUse(cemetery?.plan, design, group?.graves ?? []);
  const title = group?.cemetery ?? t("unnamedCemetery");

  const pose = useRef<(() => Pose) | null>(null);
  const { visitors, shown, show, available } = useVisitors(familyId, cemetery?.id ?? group?.cemetery ?? "", pose, litIds.at(-1) ?? null);
  const people = visitors.map((visitor) => ({ ...visitor, label: visitor.me ? t("visitorMe") : visitor.name || t("visitorUnnamed") }));

  /** Incense lit just now, by me or by somebody beside me. */
  const others = visitors.map(({ lit }) => lit).filter(Boolean).join();
  const lit = useMemo(() => new Set([...litIds, ...others.split(",")]), [litIds, others]);

  /** A couple with a record each lies in one tomb: which one shows them. */
  const hosts = useMemo(() => sharedTombs(group?.graves ?? []), [group]);
  const tombs = useMemo(
    () => placeTombs(group?.graves ?? [], cemetery?.kind === "martyrs", t, lit).map((tomb) => (tomb.id in turns && tomb.options ? { ...tomb, options: { ...tomb.options, turn: turns[tomb.id] } } : tomb)),
    [group, lit, cemetery?.kind, t, turns],
  );

  const selected = group?.graves.find(({ id }) => id === selectedId);

  /** The tomb that shows the chosen grave, and how far it is turned. */
  const chosenTomb = tombs.find(({ id }) => id === (selectedId && hosts.get(selectedId)));
  const turnChosen = (by: number) => {
    if (!chosenTomb) return;
    const { id } = chosenTomb;
    const before = chosenTomb.options?.turn ?? 0;
    const turn = by === 0 ? 0 : Math.max(-MOST_TURN, Math.min(MOST_TURN, before + by));
    if (turn === before) return;
    setTurns((all) => ({ ...all, [id]: turn }));
    run(async () => {
      const result = await turnTomb(id, turn).catch(() => ({ ok: false, error: "failed" }) as const);
      if (!result.ok) setTurns((all) => ({ ...all, [id]: before }));
      return result;
    });
  };

  const isPlaced = (id: string) => !plan || Boolean(plots.get(hosts.get(id) ?? id));
  /** Around the graves in the order of the list, each tomb once. */
  const visit = (step: 1 | -1) => {
    const round = (group?.graves ?? []).filter(({ id }) => hosts.get(id) === id && isPlaced(id));
    if (!round.length) return;
    const at = round.findIndex(({ id }) => id === (selectedId && hosts.get(selectedId)));
    setSelectedId(round[at < 0 ? (step > 0 ? 0 : round.length - 1) : (at + step + round.length) % round.length].id);
  };

  // The next grave after a while, until the viewer takes over.
  const visitNext = useRef(() => {});
  useEffect(() => {
    visitNext.current = () => visit(1);
  });
  useEffect(() => {
    if (!touring) return;
    const timer = setInterval(() => visitNext.current(), STAY_MS);
    return () => clearInterval(timer);
  }, [touring]);

  const choose = (id: string | null) => {
    if (touring) setView("overview");
    setSelectedId(id);
  };
  const look = (next: CemeteryView) => {
    setView(next);
    if (next === "tour") visit(1);
    else setSelectedId(null);
  };

  const run = (action: () => ReturnType<typeof payRespects>, done?: () => void) =>
    startTransition(async () => {
      setError(null);
      const result = await action().catch(() => ({ ok: false }) as const);
      if (!result.ok) return setError(t("actionFailed"));
      done?.();
      router.refresh();
    });

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <div className={`relative flex min-w-0 flex-col lg:flex-1 ${full ? "bg-stone-200 dark:bg-stone-900" : "gap-3"} ${fullClass}`}>
        <div className={`relative overflow-hidden bg-stone-200 dark:bg-stone-900 ${full ? "min-h-0 flex-1" : "h-[52dvh] min-h-80 rounded-3xl border border-stone-200 shadow-sm sm:h-[calc(100dvh-15rem)] sm:min-h-[28rem] dark:border-stone-700"}`}>
        <SceneFrame>
          <CemeteryScene
            key={title}
            title={title}
            tombs={tombs}
            plan={plan}
            design={design}
            north={t("north")}
            region={cemetery?.region ?? "north"}
            kind={cemetery?.kind ?? "village"}
            view={view}
            steps={steps}
            selectedId={(selectedId && hosts.get(selectedId)) ?? null}
            onSelect={choose}
            light={light}
            reducedMotion={reducedMotion}
            visitors={people}
            pose={pose}
          />
        </SceneFrame>
          <div className="absolute left-3 right-17 top-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => setView(walking ? "overview" : "walk")} aria-pressed={walking} className={`${walking ? "btn" : "btn-primary"} min-h-11 gap-2 shadow-lg`}>
              <PersonSimpleWalk weight="duotone" className="size-5" aria-hidden="true" />
              {t(walking ? "stopWalking" : "walk")}
            </button>
            {([[-1, "previousGrave", CaretLeft], [1, "nextGrave", CaretRight]] as const).map(([step, label, Icon]) => (
              <button key={label} type="button" onClick={() => {
                if (touring) setView("overview");
                visit(step);
              }} aria-label={t(label)} title={t(label)} className="btn size-11 justify-center p-0 shadow-lg">
                <Icon weight="bold" className="size-5" aria-hidden="true" />
              </button>
            ))}
          </div>
          <SceneTools
            views={(["overview", "above", "gate", "altar", "tour"] as const).map((id) => ({ id, label: t(`view_${id}`) }))}
            view={selected && !touring ? null : view}
            onView={look}
            light={light}
            onLight={setLight}
            full={full}
            onFull={toggleFull}
          />
          {walking && <WalkPad steps={steps} />}
          {!selected && (
          <p className={`pointer-events-none absolute bottom-3 flex w-fit items-center gap-2 rounded-2xl ${walking ? "left-44 right-3" : "inset-x-0 mx-auto max-w-[92%]"} bg-stone-900/70 px-4 py-2 text-xs text-white`}>
            <ArrowsOutSimple className="size-4 shrink-0" aria-hidden="true" />
            {t(walking ? "walkHint" : "sceneHint")}
          </p>
          )}
        </div>

        {selected && (
          <section
            aria-live="polite"
            className="max-h-[45dvh] overflow-y-auto rounded-2xl border border-stone-200 bg-white p-4 sm:absolute sm:bottom-3 sm:right-3 sm:w-96 sm:border-0 sm:bg-white/95 sm:shadow-xl sm:backdrop-blur dark:border-stone-700 dark:bg-stone-900 sm:dark:bg-stone-900/95 dark:sm:bg-stone-800/95"
          >
            <div className="flex items-start justify-between gap-3">
              <PersonPhoto src={selected.avatarUrl} gender={selected.gender} className="size-12" />
              <div className="min-w-0 flex-1">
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
                onClick={() => choose(null)}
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
                  onClick={() => run(() => payRespects(selected.id), () => setLitIds((ids) => [...ids, selected.id]))}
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
            {canEdit && chosenTomb?.options && (
              <div role="group" aria-label={t("turnTomb")} className="mt-2 flex flex-wrap items-center gap-2">
                <button type="button" disabled={pending} onClick={() => turnChosen(TURN_STEP)} aria-label={t("turnLeft")} className="btn min-h-11 min-w-11">
                  <ArrowCounterClockwise className="size-5" aria-hidden="true" />
                </button>
                <span className="text-sm text-stone-700 dark:text-stone-200">{t("turnedBy", { degrees: chosenTomb.options.turn ?? 0 })}</span>
                <button type="button" disabled={pending} onClick={() => turnChosen(-TURN_STEP)} aria-label={t("turnRight")} className="btn min-h-11 min-w-11">
                  <ArrowClockwise className="size-5" aria-hidden="true" />
                </button>
                {Boolean(chosenTomb.options.turn) && (
                  <button type="button" disabled={pending} onClick={() => turnChosen(0)} className="btn min-h-11">
                    {t("turnStraight")}
                  </button>
                )}
              </div>
            )}
            <p className="mt-2 text-xs text-stone-500 dark:text-stone-400">
              {selected.lastCare ? t("lastCare", { date: formatDay(selected.lastCare) }) : t("neverCared")}
            </p>
            {error && <p role="alert" className="mt-2 text-sm text-rose-600 dark:text-rose-400">{error}</p>}
          </section>
        )}
      </div>

      <aside className="flex flex-col gap-3 lg:w-72 lg:shrink-0">
        <VisitTogether
          people={people}
          graveName={(id) => graves.find((grave) => grave.id === id)?.name}
          shown={shown}
          onShow={show}
          available={available}
          recent={recent}
          onGrave={(id) => {
            setGroupIndex(groups.findIndex((other) => other.graves.some((grave) => grave.id === id)));
            choose(id);
          }}
        />
        {groups.length > 1 && (
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-stone-500 dark:text-stone-400">{t("cemetery")}</span>
            <SearchSelect
              value={String(groupIndex)}
              onChange={(next) => {
                setGroupIndex(Number(next));
                choose(null);
              }}
              options={groups.map(({ cemetery, graves: list }, index) => ({ value: String(index), label: `${cemetery ?? t("unnamedCemetery")} (${list.length})` }))}
            />
          </label>
        )}
        <ul className="max-h-80 divide-y divide-stone-100 overflow-y-auto rounded-2xl border border-stone-200 bg-white lg:max-h-[calc(100dvh-24rem)] dark:divide-stone-800 dark:border-stone-700 dark:bg-stone-900">
          {group?.graves.map((grave) => (
            <li key={grave.id}>
              <button
                type="button"
                onClick={() => choose(grave.id)}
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
                {!isPlaced(grave.id) && <span className="shrink-0 text-xs font-semibold text-amber-800 dark:text-amber-300">{t("notOnPlan")}</span>}
                {(grave.incenseBurning || lit.has(grave.id)) && (
                  <Flame weight="fill" className="size-4 shrink-0 text-amber-500" aria-label={t("incenseBurning")} />
                )}
              </button>
            </li>
          ))}
        </ul>
        <p className="flex gap-2 text-xs text-stone-500 dark:text-stone-400">
          <MapPin weight="duotone" className="size-4 shrink-0" aria-hidden="true" />
          {t(plan ? "planNote" : "layoutNote")}
        </p>
        {cemetery && (
          <Link href={`/dashboard/cemeteries/${cemetery.id}`} className="btn min-h-11">
            {t("openPlan")}
          </Link>
        )}
      </aside>
    </div>
  );
}
