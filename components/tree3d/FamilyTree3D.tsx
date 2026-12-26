"use client";

import { ArrowsClockwise, ArrowsOut, Pause } from "@phosphor-icons/react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useCallback, useMemo, useState } from "react";
import { useDashboard } from "@/components/DashboardContext";
import SceneFrame, { SceneLoading } from "@/components/three/SceneFrame";
import { useTheme } from "@/components/ThemeProvider";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { layoutTree3D } from "@/lib/tree3d/layout";
import type { Person, Relationship } from "@/types";

const FamilyTreeScene = dynamic(() => import("./FamilyTreeScene"), { ssr: false, loading: SceneLoading });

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

  if (!layout) return null;

  return (
    <div className="relative h-[calc(100dvh-20rem)] min-h-[26rem] w-full overflow-hidden rounded-3xl border border-stone-200 md:h-[calc(100dvh-17rem)] dark:border-stone-700">
      <SceneFrame>
        <FamilyTreeScene
          layout={layout}
          selectedId={memberModalId}
          onSelect={setMemberModalId}
          resetKey={resetKey}
          spinning={spinning}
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
      <p className="pointer-events-none absolute inset-x-0 bottom-3 mx-auto w-fit max-w-[92%] rounded-full bg-stone-900/70 px-4 py-2 text-center text-xs text-white">
        {layout.hidden > 0 ? t("tooLarge", { count: layout.hidden }) : t("hint")}
      </p>
    </div>
  );
}
