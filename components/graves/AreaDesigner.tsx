"use client";

import { PencilRuler } from "@phosphor-icons/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type ReactNode, useMemo, useRef, useState, useTransition } from "react";
import { saveDesign } from "@/app/actions/cemeteries";
import type { Light } from "@/components/three/light";
import SceneFrame, { SceneLoading } from "@/components/three/SceneFrame";
import SceneTools from "@/components/three/SceneTools";
import { useTheme } from "@/components/ThemeProvider";
import { useFullView } from "@/hooks/useFullView";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import type { Pose } from "@/hooks/useVisitors";
import { timSon24 } from "@/lib/fengshui/laBan";
import { layoutCemetery, layoutPlan, placeTombs, planInUse } from "@/lib/graves/cemetery";
import { ALTAR_HEIGHTS, ALTAR_PLACES, ALTAR_STYLES, altarHeight, type AreaDesign, FENCE_STYLES, FLOOR_STYLES, LIMITS } from "@/lib/graves/design";
import type { CemeterySummary, GraveSummary } from "@/lib/graves/overview";
import { isForTwo, TOMB_STYLES, type TombStyle } from "@/lib/graves/tomb";
import ColorChoice from "./ColorChoice";
import Compass from "./Compass";
import MetreInput from "./MetreInput";
import type { CemeteryView } from "./scene/CemeteryScene";
import type { Step } from "./scene/Walk";

const CemeteryScene = dynamic(() => import("./scene/CemeteryScene"), { ssr: false, loading: SceneLoading });

const LABEL = "mb-1 block text-sm font-semibold text-stone-700 dark:text-stone-200";
const FIELD = "input-base min-h-11 w-full text-base";
const FENCES = [0.45, 0.7, 1, 1.5] as const;

function Part({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-4 border-t border-stone-200 pt-5 dark:border-stone-700">
      <legend className="float-left mb-3 w-full font-serif text-lg font-bold text-stone-900 dark:text-stone-100">{title}</legend>
      {hint && <p className="clear-both text-sm text-stone-600 dark:text-stone-300">{hint}</p>}
      <div className="clear-both grid grid-cols-2 gap-4">{children}</div>
    </fieldset>
  );
}

/** One of a few, as buttons big enough for a finger. */
function Choice<T extends string>({ label, options, value, onChange }: { label: string; options: Array<{ id: T; label: string }>; value: T; onChange: (id: T) => void }) {
  return (
    <div role="group" aria-label={label} className="col-span-2">
      <p className={LABEL}>{label}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={value === option.id}
            onClick={() => onChange(option.id)}
            className="min-h-11 rounded-full border border-stone-300 px-4 text-sm font-semibold text-stone-700 aria-pressed:border-teal-700 aria-pressed:bg-teal-700 aria-pressed:text-white dark:border-stone-600 dark:text-stone-200"
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Size, direction, altar, fence, floor and stone of the area, for its editors,
 * seen in 3D before it is saved. The scene is heavy: it is there only meanwhile.
 */
export default function AreaDesigner({ cemetery, graves }: { cemetery: CemeterySummary; graves: GraveSummary[] }) {
  const t = useTranslations("areaDesign");
  const tStyle = useTranslations("tombStyles");
  const tScene = useTranslations("graveCare");
  const tDirections = useTranslations("mapDrawing.directions");
  const router = useRouter();
  const { theme } = useTheme();
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [draft, setDraft] = useState<AreaDesign | null>(null);
  const [view, setView] = useState<CemeteryView>("overview");
  const [chosenLight, setLight] = useState<Light | null>(null);
  const { full, toggle, fullClass } = useFullView();
  const [message, setMessage] = useState<"saved" | "failed" | null>(null);
  const [pending, startTransition] = useTransition();
  const steps = useRef(new Set<Step>());
  const pose = useRef<(() => Pose) | null>(null);

  // Plots are marked in the plan above, also while this is open.
  const design = useMemo<AreaDesign>(() => (draft ? { ...draft, built: cemetery.design.built } : cemetery.design), [draft, cemetery.design]);
  const plan = planInUse(cemetery.plan, design, graves);
  const tombs = useMemo(() => {
    const before = cemetery.design.tomb;
    return placeTombs(graves, cemetery.kind === "martyrs", tScene).map((tomb) => {
      const grave = graves.find(({ id }) => id === tomb.id)!;
      if (tomb.style === "martyr" || !tomb.options) return tomb;
      const follows = !grave.styleChosen && !["no_grave", "unknown", "cremated_urn"].includes(grave.status);
      return {
        ...tomb,
        style: follows ? (design.tomb.style ?? "slab") : tomb.style,
        options: { ...tomb.options, color: tomb.options.color === before.color ? design.tomb.color : tomb.options.color },
      };
    });
  }, [graves, cemetery.kind, cemetery.design.tomb, design.tomb, tScene]);
  /** What the plots need, without the size that was asked for. */
  const least = useMemo(() => {
    const free = { ...design, width: null, depth: null };
    return plan ? layoutPlan(plan, tombs, 0, free) : layoutCemetery(tombs, 0, free);
  }, [plan, tombs, design]);

  const set = (values: Partial<AreaDesign>) => {
    setView((now) => (now === "altar" ? "overview" : now));
    setMessage(null);
    setDraft((before) => before && { ...before, ...values });
  };
  const setAltar = (values: Partial<AreaDesign["altar"]>) => {
    set({ altar: { ...design.altar, ...values } });
    // Close enough to read the words; where it stands is seen from afar.
    setView("place" in values || values.style === "none" ? "overview" : "altar");
  };
  const setFence = (values: Partial<AreaDesign["fence"]>) => set({ fence: { ...design.fence, ...values } });
  const save = () =>
    startTransition(async () => {
      const result = await saveDesign(cemetery.id, design).catch(() => ({ ok: false }) as const);
      setMessage(result.ok ? "saved" : "failed");
      if (!result.ok) return;
      setDraft(null);
      router.refresh();
    });

  const { altar, fence, floor } = design;
  const heights = ALTAR_HEIGHTS[altar.style];
  const faces = design.facing === null ? null : timSon24(design.facing);
  const written = (key: "heading" | "left" | "right", most: number) => (
    <label className={`block ${key === "heading" ? "col-span-2" : "col-span-2 sm:col-span-1"}`}>
      <span className={LABEL}>{t(`altar.${key}`)}</span>
      <input type="text" maxLength={most} value={altar[key]} onChange={(event) => setAltar({ [key]: event.target.value })} className={FIELD} />
    </label>
  );

  return (
    <section aria-labelledby="area-design" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="area-design" className="text-lg font-bold text-stone-900 dark:text-stone-100">{t("title")}</h2>
        {!draft && (
          <button type="button" onClick={() => { setMessage(null); setDraft(cemetery.design); }} className="btn-primary min-h-11 gap-2">
            <PencilRuler weight="duotone" className="size-5" aria-hidden="true" />
            {t("open")}
          </button>
        )}
      </div>
      {message && (
        <p role={message === "saved" ? "status" : "alert"} className={`text-base ${message === "saved" ? "text-teal-800 dark:text-teal-300" : "text-rose-700 dark:text-rose-300"}`}>{t(message)}</p>
      )}
      <p className="max-w-2xl text-base text-stone-700 dark:text-stone-200">{t("description")}</p>
      {draft && (
      <div className="grid items-start gap-6 lg:grid-cols-2">
        {/* Stays in sight while the choices scroll by. */}
        <div className="sticky top-16 z-10 lg:top-28">
          <div className={`relative overflow-hidden rounded-3xl border border-stone-200 bg-stone-200 dark:border-stone-700 dark:bg-stone-900 h-64 sm:h-80 lg:h-[30rem] ${fullClass}`}>
            <SceneFrame>
              <CemeteryScene
                title={cemetery.name}
                tombs={tombs}
                plan={plan}
                design={design}
                north={tScene("north")}
                region={cemetery.region}
                kind={cemetery.kind}
                view={view}
                steps={steps}
                selectedId={null}
                onSelect={() => {}}
                light={chosenLight ?? (theme === "dark" ? "night" : "day")}
                reducedMotion={reducedMotion}
                visitors={[]}
                pose={pose}
              />
            </SceneFrame>
            <SceneTools
              views={(["overview", "above", "gate", "altar"] as const).map((id) => ({ id, label: tScene(`view_${id}`) }))}
              view={view}
              onView={setView}
              light={chosenLight ?? (theme === "dark" ? "night" : "day")}
              onLight={setLight}
              full={full}
              onFull={toggle}
            />
          </div>
        </div>

          <div className="space-y-6 rounded-3xl border border-stone-200 bg-white p-4 sm:p-6 dark:border-stone-700 dark:bg-stone-900">
            <Part title={t("size")} hint={t("sizeHint", { width: Math.ceil(least.width), depth: Math.ceil(least.depth) })}>
              <MetreInput label={t("width")} value={design.width} usual={least.width} min={LIMITS.width[0]} max={LIMITS.width[1]} step={0.5} onChange={(width) => set({ width })} />
              <MetreInput label={t("depth")} value={design.depth} usual={least.depth} min={LIMITS.depth[0]} max={LIMITS.depth[1]} step={0.5} onChange={(depth) => set({ depth })} />
              <MetreInput label={t("rowGap")} value={design.rowGap} usual={5} min={LIMITS.rowGap[0]} max={LIMITS.rowGap[1]} step={0.1} onChange={(rowGap) => set({ rowGap })} />
              <MetreInput label={t("columnGap")} value={design.columnGap} usual={3.4} min={LIMITS.columnGap[0]} max={LIMITS.columnGap[1]} step={0.1} onChange={(columnGap) => set({ columnGap })} />
              <MetreInput label={t("facing")} unit="°" value={design.facing} usual={180} min={0} max={359} step={1} onChange={(facing) => set({ facing })} />
              <Compass
                label={t("facing")}
                text={`${faces?.huongChinh ?? ""} ${design.facing ?? 180}°`.trim()}
                points={[tDirections("0"), tDirections("2"), tDirections("4"), tDirections("6")]}
                value={design.facing ?? 180}
                onChange={(facing) => set({ facing })}
              />
              <p className="col-span-2 self-center text-base text-stone-700 dark:text-stone-200">
                {faces ? t("faces", { direction: faces.huongChinh, mountain: faces.son }) : t("facingUnknown")}{" "}
                <Link href={`/dashboard/fengshui?degree=${design.facing ?? 180}`} className="font-semibold text-teal-700 underline dark:text-teal-300">{t("checkFacing")}</Link>
              </p>
            </Part>

            <Part title={t("altar.title")}>
              <Choice label={t("altar.style")} options={ALTAR_STYLES.map((id) => ({ id, label: t(`altar.styles.${id}`) }))} value={altar.style} onChange={(style) => setAltar({ style, height: null })} />
              {altar.style !== "none" && (
                <>
                  <Choice label={t("altar.place")} options={ALTAR_PLACES.map((id) => ({ id, label: t(`altar.places.${id}`) }))} value={altar.place} onChange={(place) => setAltar({ place })} />
                  <MetreInput key={altar.style} label={t("height")} value={altar.height} usual={altarHeight({ ...altar, height: null })} min={heights.min} max={heights.max} onChange={(height) => setAltar({ height })} />
                  <MetreInput label={t("width")} value={altar.width} usual={3.2} min={LIMITS.altarWidth[0]} max={LIMITS.altarWidth[1]} step={0.1} onChange={(width) => setAltar({ width: width ?? 3.2 })} />
                  {altar.style !== "urn" && written("heading", 80)}
                  {!["urn", "table"].includes(altar.style) && (
                    <>
                      {written("right", 60)}
                      {written("left", 60)}
                    </>
                  )}
                  <div className="col-span-2">
                    <ColorChoice label={t("stoneColor")} value={altar.color} onChange={(color) => setAltar({ color })} />
                  </div>
                </>
              )}
            </Part>

            <Part title={t("fence.title")}>
              <Choice label={t("fence.style")} options={FENCE_STYLES.map((id) => ({ id, label: t(`fence.styles.${id}`) }))} value={fence.style} onChange={(style) => setFence({ style })} />
              {fence.style !== "none" && (
                <>
                  <Choice
                    label={t("fence.common")}
                    options={FENCES.map((height) => ({ id: String(height), label: t("fence.centimetres", { height: height * 100 }) }))}
                    value={String(fence.height)}
                    onChange={(height) => setFence({ height: Number(height) })}
                  />
                  <MetreInput label={t("height")} value={fence.height} usual={0.7} min={LIMITS.fenceHeight[0]} max={LIMITS.fenceHeight[1]} onChange={(height) => setFence({ height: height ?? 0.7 })} />
                  <div className="col-span-2">
                    <ColorChoice label={t("color")} value={fence.color} onChange={(color) => setFence({ color })} />
                  </div>
                </>
              )}
              <label className="col-span-2 flex min-h-11 cursor-pointer items-center gap-3 text-base text-stone-800 dark:text-stone-100">
                <input type="checkbox" checked={design.gate} onChange={(event) => set({ gate: event.target.checked })} className="size-5 accent-teal-700" />
                {t("gate")}
              </label>
            </Part>

            <Part title={t("floor.title")}>
              <Choice label={t("floor.style")} options={FLOOR_STYLES.map((id) => ({ id, label: t(`floor.styles.${id}`) }))} value={floor.style} onChange={(style) => set({ floor: { style, color: null } })} />
              {floor.style !== "grass" && (
                <div className="col-span-2">
                  <ColorChoice label={t("color")} value={floor.color} onChange={(color) => set({ floor: { ...floor, color } })} />
                </div>
              )}
            </Part>

            <Part title={t("tombs")} hint={t("tombsHint")}>
              <label className="col-span-2 block">
                <span className={LABEL}>{t("tombStyle")}</span>
                <select value={design.tomb.style ?? ""} onChange={(event) => set({ tomb: { ...design.tomb, style: (event.target.value || null) as TombStyle | null } })} className={FIELD}>
                  <option value="">{t("usual")}</option>
                  {TOMB_STYLES.filter((style) => !isForTwo(style)).map((style) => (
                    <option key={style} value={style}>{tStyle(`style.${style}`)}</option>
                  ))}
                </select>
              </label>
              <div className="col-span-2">
                <ColorChoice label={t("stoneColor")} value={design.tomb.color} onChange={(color) => set({ tomb: { ...design.tomb, color } })} />
              </div>
            </Part>

            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={pending} onClick={save} className="btn-primary min-h-11 disabled:opacity-60">{t("save")}</button>
              <button type="button" disabled={pending} onClick={() => setDraft(null)} className="btn min-h-11">{t("cancel")}</button>
            </div>
          </div>
      </div>
      )}
    </section>
  );
}
