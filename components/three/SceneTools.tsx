"use client";

import { Check, CornersIn, CornersOut, CubeFocus, Moon, Sun, SunHorizon } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { type Light, LIGHTS } from "./light";

const LIGHT_ICONS = { day: Sun, dusk: SunHorizon, night: Moon };

interface SceneToolsProps<View extends string> {
  /** Ways to look at the scene, in the order shown. */
  views: ReadonlyArray<{ id: View; label: string }>;
  /** None when the viewer moved away from all of them. */
  view: View | null;
  onView: (view: View) => void;
  light: Light;
  onLight: (light: Light) => void;
  full: boolean;
  onFull: () => void;
  /** Something of this scene to show or hide. */
  option?: { label: string; on: boolean; toggle: () => void };
  /** More choices in the panel. */
  more?: ReactNode;
  /** More buttons under these. */
  children?: ReactNode;
}

/** The buttons in the corner of every 3D scene. Goes inside its positioned frame. */
export default function SceneTools<View extends string>({ views, view, onView, light, onLight, full, onFull, option, more, children }: SceneToolsProps<View>) {
  const t = useTranslations("scene3d");
  const [open, setOpen] = useState(false);
  const tools = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (event: PointerEvent) => {
      if (!tools.current?.contains(event.target as Node)) setOpen(false);
    };
    const key = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setOpen(false);
    };
    window.addEventListener("pointerdown", away);
    window.addEventListener("keydown", key, true);
    return () => {
      window.removeEventListener("pointerdown", away);
      window.removeEventListener("keydown", key, true);
    };
  }, [open]);

  const choice = (on: boolean) =>
    `flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-2 text-sm font-medium transition-colors ${
      on
        ? "border-teal-600 bg-teal-50 text-teal-800 dark:border-teal-500 dark:bg-teal-900/50 dark:text-teal-100"
        : "border-stone-200 text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800"
    }`;

  return (
    <div ref={tools} className="pointer-events-none absolute inset-3 z-20 flex items-start justify-end gap-2">
      {open && (
        <div className="pointer-events-auto max-h-full w-64 max-w-[calc(100%-3.25rem)] overflow-y-auto rounded-2xl border border-stone-200 bg-white/95 p-3 shadow-xl dark:border-stone-700 dark:bg-stone-900/95">
          <div role="group" aria-label={t("view")} className="grid grid-cols-2 gap-2">
            {views.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                aria-pressed={id === view}
                onClick={() => {
                  onView(id);
                  setOpen(false);
                }}
                className={choice(id === view)}
              >
                {label}
              </button>
            ))}
          </div>
          <div role="group" aria-label={t("light")} className="mt-2 grid grid-cols-3 gap-2">
            {LIGHTS.map((id) => {
              const Icon = LIGHT_ICONS[id];
              return (
                <button key={id} type="button" aria-pressed={id === light} onClick={() => onLight(id)} className={`${choice(id === light)} flex-col gap-0! py-1.5 text-xs!`}>
                  <Icon weight="duotone" className="size-5" aria-hidden="true" />
                  {t(id)}
                </button>
              );
            })}
          </div>
          {option && (
            <button type="button" aria-pressed={option.on} onClick={option.toggle} className={`${choice(option.on)} mt-2 w-full`}>
              {option.on && <Check weight="bold" className="size-4" aria-hidden="true" />}
              {option.label}
            </button>
          )}
          {more && <div className="mt-3 border-t border-stone-200 pt-3 dark:border-stone-700">{more}</div>}
        </div>
      )}
      <div className="pointer-events-auto flex flex-col gap-2">
        <button type="button" onClick={onFull} aria-pressed={full} aria-label={t("full")} title={t(full ? "leaveFull" : "full")} className="btn size-11 px-0 shadow-lg">
          {full ? <CornersIn weight="bold" className="size-5" aria-hidden="true" /> : <CornersOut weight="bold" className="size-5" aria-hidden="true" />}
        </button>
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={t("view")} title={t("view")} className="btn size-11 px-0 shadow-lg">
          <CubeFocus weight="duotone" className="size-5" aria-hidden="true" />
        </button>
        {children}
      </div>
    </div>
  );
}
