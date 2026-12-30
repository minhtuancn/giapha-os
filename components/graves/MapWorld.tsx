"use client";

import { ArrowsOutSimple, ArrowSquareOut, CaretLeft, CaretRight, CubeFocus, MapTrifold, PersonSimpleWalk, X } from "@phosphor-icons/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useMemo, useRef, useState } from "react";
import type { Light } from "@/components/three/light";
import SceneFrame, { SceneLoading } from "@/components/three/SceneFrame";
import SceneTools from "@/components/three/SceneTools";
import { useTheme } from "@/components/ThemeProvider";
import { useFullView } from "@/hooks/useFullView";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import type { Drawing } from "@/lib/graves/drawing";
import type { Corner } from "@/lib/graves/plan";
import type { Region } from "@/lib/graves/tomb";
import { buildWorld, groundOf, type WorldTomb } from "@/lib/graves/world";
import type { MapView } from "./scene/MapScene";
import type { Step } from "./scene/Walk";
import WalkPad from "./WalkPad";

const MapScene = dynamic(() => import("./scene/MapScene"), { ssr: false, loading: SceneLoading });

/** Between the map and the same place in 3D. */
export function MapSwitch({ solid, onChange }: { solid: boolean; onChange: (solid: boolean) => void }) {
  const t = useTranslations("mapDrawing");
  return (
    <div role="group" aria-label={t("showAs")} className="flex w-fit gap-1 rounded-2xl border border-stone-200 bg-white p-1 dark:border-stone-700 dark:bg-stone-900">
      {([[false, "asMap", MapTrifold], [true, "as3d", CubeFocus]] as const).map(([value, label, Icon]) => (
        <button
          key={label}
          type="button"
          aria-pressed={solid === value}
          onClick={() => onChange(value)}
          className={`flex min-h-11 items-center gap-2 rounded-xl px-4 text-base font-semibold transition-colors ${solid === value ? "bg-teal-700 text-white" : "text-stone-700 hover:bg-stone-100 dark:text-stone-200 dark:hover:bg-stone-800"}`}
        >
          <Icon weight="duotone" className="size-5" aria-hidden="true" />
          {t(label)}
        </button>
      ))}
    </div>
  );
}

interface MapWorldProps {
  title: string;
  region: Region;
  drawing: Drawing;
  tombs: WorldTomb[];
  edges?: Array<{ id: string; color: string; boundary: Corner[] }>;
  /** The way tombs face that nobody turned yet. */
  usualFacing?: number;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}

/** A cemetery in 3D the way it is drawn on the map: paths, gates, areas and every tomb where it stands. */
export default function MapWorld({ title, region, drawing, tombs, edges, usualFacing, selectedId, onSelect }: MapWorldProps) {
  const t = useTranslations("graveCare");
  const tDrawing = useTranslations("mapDrawing");
  const { theme } = useTheme();
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [view, setView] = useState<MapView>("overview");
  const [chosenLight, setLight] = useState<Light | null>(null);
  const light = chosenLight ?? (theme === "dark" ? "night" : "day");
  const { full, toggle: toggleFull, fullClass } = useFullView();
  const steps = useRef(new Set<Step>());
  const walking = view === "walk";

  const world = useMemo(() => buildWorld(drawing, tombs, usualFacing), [drawing, tombs, usualFacing]);
  const corners = useMemo(() => (world ? (edges ?? []).map(({ id, color, boundary }) => ({ id, color, corners: boundary.map((corner) => groundOf(world.origin, corner)) })) : []), [world, edges]);
  const standing = useMemo(() => new Set(world?.tombs.map(({ id }) => id)), [world]);
  const round = tombs.filter(({ id }) => standing.has(id));
  const selected = round.find(({ people }) => selectedId !== null && people.includes(selectedId));

  const visit = (step: 1 | -1) => {
    if (!round.length) return;
    const at = selected ? round.indexOf(selected) : -1;
    onSelect(round[at < 0 ? (step > 0 ? 0 : round.length - 1) : (at + step + round.length) % round.length].id);
  };

  if (!world) return <p className="flex h-full items-center justify-center p-6 text-center text-base text-stone-600 dark:text-stone-300">{tDrawing("nothingToBuild")}</p>;
  return (
    <div className={`relative h-full w-full overflow-hidden bg-stone-200 dark:bg-stone-900 ${fullClass}`}>
      <SceneFrame>
        <MapScene
          title={title}
          world={world}
          tombs={tombs}
          edges={corners}
          region={region}
          north={t("north")}
          view={view}
          steps={steps}
          selectedId={selected?.id ?? null}
          onSelect={onSelect}
          light={light}
          reducedMotion={reducedMotion}
        />
      </SceneFrame>
      <div className="absolute top-3 right-17 left-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => setView(walking ? "overview" : "walk")} aria-pressed={walking} className={`${walking ? "btn" : "btn-primary"} min-h-11 gap-2 shadow-lg`}>
          <PersonSimpleWalk weight="duotone" className="size-5" aria-hidden="true" />
          {t(walking ? "stopWalking" : "walk")}
        </button>
        {round.length > 1 &&
          ([[-1, "previousGrave", CaretLeft], [1, "nextGrave", CaretRight]] as const).map(([step, label, Icon]) => (
            <button key={label} type="button" onClick={() => visit(step)} aria-label={t(label)} title={t(label)} className="btn size-11 justify-center p-0 shadow-lg">
              <Icon weight="bold" className="size-5" aria-hidden="true" />
            </button>
          ))}
      </div>
      <SceneTools
        views={(["overview", "above", "gate"] as const).map((id) => ({ id, label: t(`view_${id}`) }))}
        view={selected || walking ? null : view}
        onView={(next) => {
          setView(next);
          onSelect(null);
        }}
        light={light}
        onLight={setLight}
        full={full}
        onFull={toggleFull}
      />
      {walking && <WalkPad steps={steps} />}
      {selected ? (
        <section aria-live="polite" className={`absolute right-3 bottom-3 rounded-2xl bg-white/95 p-4 shadow-xl dark:bg-stone-900/95 ${walking ? "left-44 sm:left-auto sm:w-80" : "left-3 sm:left-auto sm:w-80"}`}>
          <div className="flex items-start gap-3">
            <span className="mt-2 size-3.5 shrink-0 rounded-full" style={{ backgroundColor: selected.color }} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <h3 className="font-serif text-lg font-bold break-words text-stone-900 dark:text-stone-100">{selected.label}</h3>
              {selected.about && <p className="text-base text-stone-600 dark:text-stone-300">{selected.about}</p>}
              {selected.href && (
                <Link href={selected.href} className="btn mt-2 min-h-11 gap-2">
                  <ArrowSquareOut weight="duotone" className="size-5" aria-hidden="true" />
                  {t(selected.href.startsWith("/memorial/") ? "openMemorial" : "openRecord")}
                </Link>
              )}
            </div>
            <button type="button" onClick={() => onSelect(null)} aria-label={t("showAll")} className="-mt-1 -mr-1 inline-flex size-11 shrink-0 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-800">
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>
        </section>
      ) : (
        <p className={`pointer-events-none absolute bottom-3 flex w-fit items-center gap-2 rounded-2xl bg-stone-900/70 px-4 py-2 text-xs text-white ${walking ? "right-3 left-44" : "inset-x-0 mx-auto max-w-[92%]"}`}>
          <ArrowsOutSimple className="size-4 shrink-0" aria-hidden="true" />
          {t(walking ? "walkHint" : round.length ? "sceneHint" : "lookHint")}
        </p>
      )}
    </div>
  );
}
