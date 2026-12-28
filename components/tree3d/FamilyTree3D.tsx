"use client";

import { ArrowsClockwise, ArrowsOut, Pause, Play } from "@phosphor-icons/react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useDashboard } from "@/components/DashboardContext";
import SceneFrame, { SceneLoading } from "@/components/three/SceneFrame";
import { useTheme } from "@/components/ThemeProvider";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { layoutTree3D } from "@/lib/tree3d/layout";
import type { Person, Relationship } from "@/types";

const FamilyTreeScene = dynamic(() => import("./FamilyTreeScene"), { ssr: false, loading: SceneLoading });

/** How long the whole life of the tree plays, and how often it is redrawn. */
const PLAY_MS = 14_000;
const STEP_MS = 90;

interface FamilyTree3DProps {
  personsMap: Map<string, Person>;
  relationships: Relationship[];
  roots: Person[];
}

export default function FamilyTree3D({ personsMap, relationships, roots }: FamilyTree3DProps) {
  const t = useTranslations("tree3d");
  const { theme } = useTheme();
  const { memberModalId, setMemberModalId } = useDashboard();
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [spinning, setSpinning] = useState(true);
  const [resetKey, setResetKey] = useState(0);
  const root = roots[0];
  const layout = useMemo(() => (root ? layoutTree3D(root, personsMap, relationships) : null), [root, personsMap, relationships]);
  const generationLabel = useCallback((depth: number) => t("generation", { number: (root?.generation ?? 1) + depth }), [t, root]);

  // The year shown belongs to one tree; another ancestor starts with the whole tree again.
  const [shown, setShown] = useState<{ layout: typeof layout; year: number } | null>(null);
  const [playing, setPlaying] = useState(false);
  const year = shown && shown.layout === layout ? shown.year : (layout?.lastYear ?? 0);

  useEffect(() => {
    if (!playing || !layout) return;
    const step = ((layout.lastYear - layout.firstYear) * STEP_MS) / PLAY_MS;
    const timer = setTimeout(() => {
      const next = Math.min(layout.lastYear, year + step);
      setShown({ layout, year: next });
      if (next >= layout.lastYear) setPlaying(false);
    }, STEP_MS);
    return () => clearTimeout(timer);
  }, [playing, layout, year]);

  if (!layout) return null;

  const dated = layout.marks.length > 0;
  const born = layout.nodes.reduce((sum, node) => sum + (node.year <= year ? 1 : 0) + (node.spouseYear <= year ? node.spouses.length : 0), 0);
  const togglePlay = () => {
    if (!playing && year >= layout.lastYear) setShown({ layout, year: layout.firstYear });
    setPlaying(!playing);
  };

  return (
    <div className="relative h-[calc(100dvh-20rem)] min-h-[26rem] w-full overflow-hidden rounded-3xl border border-stone-200 md:h-[calc(100dvh-17rem)] dark:border-stone-700">
      <SceneFrame>
        <FamilyTreeScene
          layout={layout}
          selectedId={memberModalId}
          onSelect={setMemberModalId}
          resetKey={resetKey}
          spinning={spinning}
          year={year}
          night={theme === "dark"}
          reducedMotion={reducedMotion}
          generationLabel={generationLabel}
        />
      </SceneFrame>
      <div className="absolute right-3 top-3 flex flex-col gap-2">
        {!reducedMotion && (
          <button
            type="button"
            onClick={() => setSpinning((on) => !on)}
            aria-pressed={spinning}
            aria-label={t("spin")}
            title={t("spin")}
            className="btn size-11 px-0"
          >
            {spinning ? <Pause weight="duotone" className="size-5" aria-hidden="true" /> : <ArrowsClockwise weight="duotone" className="size-5" aria-hidden="true" />}
          </button>
        )}
        <button type="button" onClick={() => setResetKey((key) => key + 1)} aria-label={t("reset")} title={t("reset")} className="btn size-11 px-0">
          <ArrowsOut weight="duotone" className="size-5" aria-hidden="true" />
        </button>
      </div>
      <div className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-col items-center gap-2">
        <p className="rounded-full bg-stone-900/70 px-4 py-2 text-center text-xs text-white">
          {layout.hidden > 0 ? t("tooLarge", { count: layout.hidden }) : t("hint")}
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
