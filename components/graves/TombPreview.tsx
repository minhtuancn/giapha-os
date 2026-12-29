"use client";

import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import type { Light } from "@/components/three/light";
import SceneFrame, { SceneLoading } from "@/components/three/SceneFrame";
import SceneTools from "@/components/three/SceneTools";
import { useTheme } from "@/components/ThemeProvider";
import { useFullView } from "@/hooks/useFullView";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import type { TombData } from "@/lib/graves/tomb";
import type { TombView } from "./scene/TombScene";

const TombScene = dynamic(() => import("./scene/TombScene"), { ssr: false, loading: SceneLoading });

interface TombPreviewProps {
  tomb: TombData;
  /** Evening light whatever the theme, for dark pages. */
  night?: boolean;
  fallback?: ReactNode;
  className?: string;
}

/** A single grave in 3D, with a flat drawing where 3D is not available. */
export default function TombPreview({ tomb, night, fallback, className = "h-80" }: TombPreviewProps) {
  const t = useTranslations("scene3d");
  const { theme } = useTheme();
  const [view, setView] = useState<{ id: TombView }>({ id: "corner" });
  const [chosenLight, setLight] = useState<Light | null>(null);
  const light = chosenLight ?? ((night ?? theme === "dark") ? "night" : "day");
  const { full, toggle, fullClass } = useFullView();
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  return (
    <div className={`relative overflow-hidden rounded-3xl border border-stone-200 bg-stone-100 dark:border-stone-700 dark:bg-stone-900 ${className} ${fullClass}`}>
      <SceneFrame fallback={fallback}>
        <TombScene tomb={tomb} view={view} light={light} zoom={full} reducedMotion={reducedMotion} />
        <SceneTools
          views={(["corner", "front", "side", "above"] as const).map((id) => ({ id, label: t(`tomb_${id}`) }))}
          view={view.id}
          onView={(id) => setView({ id })}
          light={light}
          onLight={setLight}
          full={full}
          onFull={toggle}
        />
      </SceneFrame>
    </div>
  );
}
