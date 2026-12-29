import { useTranslations } from "next-intl";
import { useCallback } from "react";
import type { Shape } from "@/lib/graves/drawing";

/** The name someone gave to what is drawn, or what it is. */
export function useShapeName() {
  const t = useTranslations("mapDrawing");
  return useCallback((shape: Shape) => shape.label || t(`kinds.${shape.kind}`), [t]);
}
