"use client";

import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import SceneFrame, { SceneLoading } from "@/components/three/SceneFrame";
import { useTheme } from "@/components/ThemeProvider";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import type { TombData } from "@/lib/graves/tomb";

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
  const { theme } = useTheme();
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  return (
    <div className={`overflow-hidden rounded-3xl border border-stone-200 bg-stone-100 dark:border-stone-700 dark:bg-stone-900 ${className}`}>
      <SceneFrame fallback={fallback}>
        <TombScene tomb={tomb} night={night ?? theme === "dark"} reducedMotion={reducedMotion} />
      </SceneFrame>
    </div>
  );
}
