"use client";

import { Component, type ReactNode } from "react";
import { CubeTransparent } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useClientValue } from "@/hooks/useClientValue";
import { noteRenderer } from "./quality";

let webgl: boolean | undefined;

function hasWebGL(): boolean {
  if (webgl === undefined) {
    try {
      const context = document.createElement("canvas").getContext("webgl2");
      webgl = context !== null;
      const names = context?.getExtension("WEBGL_debug_renderer_info");
      if (context && names) noteRenderer(String(context.getParameter(names.UNMASKED_RENDERER_WEBGL)));
      context?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      webgl = false;
    }
  }
  return webgl;
}

class SceneBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** What a scene shows while its code and textures load. */
export function SceneLoading() {
  const t = useTranslations("scene3d");
  return (
    <div role="status" className="flex h-full w-full flex-col items-center justify-center gap-3 text-sm text-stone-500 dark:text-stone-400">
      <CubeTransparent weight="duotone" className="size-10 animate-pulse text-teal-600" aria-hidden="true" />
      {t("loading")}
    </div>
  );
}

/** Holds a 3D scene; browsers that cannot draw it get `fallback` or a notice. */
export default function SceneFrame({ children, fallback }: { children: ReactNode; fallback?: ReactNode }) {
  const t = useTranslations("scene3d");
  const supported = useClientValue(hasWebGL, true);
  const notice = fallback ?? (
    <div className="flex h-full w-full items-center justify-center p-6 text-center text-sm text-stone-500 dark:text-stone-400">
      {t("unsupported")}
    </div>
  );

  if (!supported) return <>{notice}</>;
  return <SceneBoundary fallback={notice}>{children}</SceneBoundary>;
}
