"use client";

import { useDates } from "@/components/DisplayProvider";
import { ArrowCounterClockwise, ArrowLeft, ArrowsClockwise, Camera, CircleNotch, Pause, Play } from "@phosphor-icons/react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import BaseToolbar from "@/components/BaseToolbar";
import { useDashboard } from "@/components/DashboardContext";
import ConfirmModal from "@/components/ConfirmModal";
import type { Light } from "@/components/three/light";
import SceneFrame, { SceneLoading } from "@/components/three/SceneFrame";
import SceneTools from "@/components/three/SceneTools";
import type { TakePicture } from "@/components/three/Shutter";
import { GenerationFields, PeopleFields } from "@/components/tree/TreeFilterFields";
import { useTreeFilters } from "@/components/tree/useTreeFilters";
import { useTheme } from "@/components/ThemeProvider";
import { useFullView } from "@/hooks/useFullView";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { generationsAbove, layoutTree3D, MAX_NODES } from "@/lib/tree3d/layout";
import type { Person, Relationship } from "@/types";
import type { TreeView } from "./FamilyTreeScene";

const FamilyTreeScene = dynamic(() => import("./FamilyTreeScene"), { ssr: false, loading: SceneLoading });

/** How long the whole life of the tree plays, and how often it is redrawn. */
const PLAY_MS = 14_000;
const STEP_MS = 90;

const SKY: Record<Light, string> = {
  day: "from-sky-200 via-sky-50 to-lime-50",
  dusk: "from-indigo-300 via-orange-200 to-amber-100",
  night: "from-slate-950 via-slate-900 to-emerald-950",
};

interface FamilyTree3DProps {
  personsMap: Map<string, Person>;
  relationships: Relationship[];
  roots: Person[];
  /** Exporting needs an account; false for visitors of a public tree. */
  canExport?: boolean;
}

export default function FamilyTree3D({ personsMap, relationships, roots, canExport = true }: FamilyTree3DProps) {
  const show = useDates();
  const t = useTranslations("tree3d");
  const { theme } = useTheme();
  const { memberModalId, cardId, openPerson, setRootId } = useDashboard();
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [spinning, setSpinning] = useState(true);
  // A new object at every choice: the same view again goes back to it.
  const [view, setView] = useState<{ id: TreeView }>({ id: "whole" });
  const [leaves, setLeaves] = useState(true);
  const [chosenLight, setLight] = useState<Light | null>(null);
  const light = chosenLight ?? (theme === "dark" ? "night" : "day");
  const { full, toggle: toggleFull, fullClass } = useFullView();
  const look = (id: TreeView) => {
    setFocusId(null);
    setView({ id });
  };
  /** Stays marked in the tree after their details are closed. */
  const [focusId, setFocusId] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [asked, setAsked] = useState<string | null>(null);
  /** The trees left for one of their branches, to go back. */
  const [left, setLeft] = useState<Person[]>([]);
  const root = roots[0];
  const filters = useTreeFilters();
  const { hideRes, hideDau, hideMales, hideFemales, genFrom, genTo } = filters;
  const layout = useMemo(
    () => (root ? layoutTree3D(root, personsMap, relationships, MAX_NODES, { hideRes, hideDau, hideMales, hideFemales, genFrom, genTo }) : null),
    [root, personsMap, relationships, hideRes, hideDau, hideMales, hideFemales, genFrom, genTo],
  );
  const shutterRef = useRef<TakePicture | null>(null);
  const [taking, setTaking] = useState(false);
  const [failed, setFailed] = useState(false);
  const generation = useMemo(() => (root ? (root.generation ?? generationsAbove(root.id, relationships) + 1) : 1), [root, relationships]);
  const generationLabel = useCallback((depth: number) => t("generation", { number: generation + depth }), [t, generation]);

  // The year shown belongs to one tree; another ancestor starts with the whole tree again.
  const [shown, setShown] = useState<{ layout: typeof layout; year: number } | null>(null);
  const [playing, setPlaying] = useState(false);
  const year = shown && shown.layout === layout ? shown.year : (layout?.lastYear ?? 0);

  // By the clock, not by the number of drawings: a slow phone skips years instead of taking minutes.
  const lastStep = useRef<number | null>(null);
  useEffect(() => {
    if (!playing || !layout) {
      lastStep.current = null;
      return;
    }
    lastStep.current ??= performance.now();
    const timer = setTimeout(() => {
      const now = performance.now();
      const passed = now - (lastStep.current ?? now);
      lastStep.current = now;
      const next = Math.min(layout.lastYear, year + ((layout.lastYear - layout.firstYear) * passed) / PLAY_MS);
      setShown({ layout, year: next });
      if (next >= layout.lastYear) setPlaying(false);
    }, STEP_MS);
    return () => clearTimeout(timer);
  }, [playing, layout, year]);

  const showPerson = useCallback(
    (id: string) => {
      setFocusId(id);
      openPerson(id);
    },
    [openPerson],
  );

  if (!layout || !root) return null;

  const branchOf = (id: string | null) => layout.nodes.find(({ person }) => person.id === id);
  const pointed = branchOf(hovered);
  const question = branchOf(asked);

  const showTree = (id: string) => {
    setFocusId(null);
    setHovered(null);
    setAsked(null);
    setPlaying(false);
    setRootId(id);
  };
  // A twig that ends in one person has no tree of its own: show that person.
  const pickBranch = (id: string) => {
    if ((branchOf(id)?.weight ?? 1) > 1) setAsked(id);
    else showPerson(id);
  };
  const goBack = () => {
    showTree(left[left.length - 1].id);
    setLeft(left.slice(0, -1));
  };
  const hint = pointed
    ? pointed.weight > 1
      ? t("branchHint", { name: pointed.person.full_name, count: pointed.weight - 1 })
      : t("personHint", { name: pointed.person.full_name })
    : layout.hidden > 0
      ? t("tooLarge", { count: layout.hidden })
      : t("hint");

  const dated = layout.marks.length > 0;
  const named = layout.nodes.filter(({ bare }) => !bare);
  const takePicture = () => {
    if (!shutterRef.current) throw new Error("The scene is not drawn yet");
    const note = [t("pictureCount", { count: named.reduce((sum, { spouses }) => sum + 1 + spouses.length, 0) }), show.day(new Date())].join(" · ");
    return shutterRef.current({ title: t("pictureTitle", { name: root.full_name }), note });
  };
  const savePicture = async () => {
    setTaking(true);
    setFailed(false);
    try {
      const url = URL.createObjectURL(await takePicture());
      const link = document.createElement("a");
      link.href = url;
      link.download = `giapha-3d-${new Date().toISOString().slice(0, 10)}.png`;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (error) {
      console.error("Taking the picture failed:", error);
      setFailed(true);
    } finally {
      setTaking(false);
    }
  };
  const born = named.reduce((sum, node) => sum + (node.year <= year ? 1 : 0) + (node.spouseYear <= year ? node.spouses.length : 0), 0);
  const togglePlay = () => {
    if (!playing && year >= layout.lastYear) setShown({ layout, year: layout.firstYear });
    setPlaying(!playing);
  };

  return (
    <div className={`relative h-full w-full overflow-hidden rounded-3xl border border-stone-200 bg-gradient-to-b dark:border-stone-700 ${SKY[light]} ${fullClass}`}>
      <SceneFrame>
        <FamilyTreeScene
          layout={layout}
          selectedId={cardId ?? memberModalId ?? focusId}
          onSelect={showPerson}
          branchId={asked ?? hovered}
          onBranchHover={setHovered}
          onBranchPick={pickBranch}
          view={view}
          leaves={leaves}
          spinning={spinning && !focusId}
          year={year}
          light={light}
          reducedMotion={reducedMotion}
          generationLabel={generationLabel}
          shutterRef={shutterRef}
        />
      </SceneFrame>
      <BaseToolbar filters={filters} canExport={canExport} scene={async () => takePicture()} />
      {left.length > 0 && (
        <button type="button" onClick={goBack} className="btn absolute left-3 top-3 h-11 max-w-[calc(100%-5.5rem)]">
          <ArrowLeft weight="bold" className="size-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{t("back", { name: left[left.length - 1].full_name })}</span>
        </button>
      )}
      <ConfirmModal
        open={question !== undefined}
        onClose={() => setAsked(null)}
        onConfirm={() => {
          if (!question) return;
          setLeft([...left, root]);
          showTree(question.person.id);
        }}
        title={t("switchTitle", { name: question?.person.full_name ?? "" })}
        description={t("switchText", { count: (question?.weight ?? 1) - 1 })}
        confirmText={t("switchConfirm")}
        cancelText={t("switchCancel")}
      />
      <SceneTools
        views={(["whole", "above", "below", "founder"] as const).map((id) => ({ id, label: t(`view_${id}`) }))}
        view={focusId ? null : view.id}
        onView={look}
        light={light}
        onLight={setLight}
        full={full}
        onFull={toggleFull}
        option={{ label: t("leaves"), on: leaves, toggle: () => setLeaves(!leaves) }}
        more={
          // The bar with the filters lies under a scene that fills the screen.
          full && (
            <div className="space-y-3">
              <GenerationFields filters={filters} />
              <PeopleFields filters={filters} />
            </div>
          )
        }
      >
        {!reducedMotion && (
          <button
            type="button"
            onClick={() => setSpinning((on) => !on)}
            aria-pressed={spinning}
            aria-label={t("spin")}
            title={t("spin")}
            className="btn size-11 px-0 shadow-lg"
          >
            {spinning ? <Pause weight="duotone" className="size-5" aria-hidden="true" /> : <ArrowsClockwise weight="duotone" className="size-5" aria-hidden="true" />}
          </button>
        )}
        <button type="button" onClick={() => look("whole")} aria-label={t("reset")} title={t("reset")} className="btn size-11 px-0 shadow-lg">
          <ArrowCounterClockwise weight="bold" className="size-5" aria-hidden="true" />
        </button>
        {canExport && (
          <button type="button" onClick={savePicture} disabled={taking} aria-label={t("picture")} title={t("picture")} className="btn size-11 px-0 shadow-lg">
            {taking ? <CircleNotch className="size-5 animate-spin" aria-hidden="true" /> : <Camera weight="duotone" className="size-5" aria-hidden="true" />}
          </button>
        )}
      </SceneTools>
      <div className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-col items-center gap-2">
        {failed && (
          <p role="alert" className="rounded-xl bg-rose-700 px-4 py-2 text-center text-sm font-medium text-white">
            {t("pictureFailed")}
          </p>
        )}
        <p className="rounded-full bg-stone-900/70 px-4 py-2 text-center text-xs text-white">
          {hint}
        </p>
        {dated && (
          <div className="pointer-events-auto flex w-full max-w-2xl items-center gap-3 rounded-2xl border border-stone-200 bg-white/95 px-3 py-2 dark:border-stone-700 dark:bg-stone-900/95">
            <button type="button" onClick={togglePlay} aria-label={playing ? t("pause") : t("grow")} title={playing ? t("pause") : t("grow")} className="btn size-11 shrink-0 px-0">
              {playing ? <Pause weight="fill" className="size-5" aria-hidden="true" /> : <Play weight="fill" className="size-5" aria-hidden="true" />}
            </button>
            <input
              type="range"
              min={Math.floor(layout.firstYear)}
              max={Math.ceil(layout.lastYear)}
              value={Math.round(year)}
              onChange={(event) => {
                setPlaying(false);
                setShown({ layout, year: Number(event.target.value) });
              }}
              aria-label={t("timeline")}
              aria-valuetext={t("yearCount", { year: String(Math.round(year)), count: born })}
              className="h-11 min-w-0 flex-1 accent-teal-700"
            />
            <span className="w-32 shrink-0 whitespace-nowrap text-right text-sm font-semibold tabular-nums text-stone-800 dark:text-stone-100">
              {t("yearCount", { year: String(Math.round(year)), count: born })}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
