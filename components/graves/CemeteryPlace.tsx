"use client";

import { ArrowCounterClockwise, Crosshair, MapPin, NavigationArrow, Polygon as PolygonIcon, Trash } from "@phosphor-icons/react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo, useState, useTransition } from "react";
import CoordinateInput from "@/components/CoordinateInput";
import { type CemeteryInput, saveCemetery } from "@/app/actions/cemeteries";
import { directionsUrl } from "@/lib/graves/format";
import type { CemeterySummary, GraveSummary } from "@/lib/graves/overview";
import { boundaryArea, boundaryCenter, type Corner, MAX_CORNERS } from "@/lib/graves/plan";
import { inputOf } from "./cemeteryInput";

const CemeteryPlaceView = dynamic(() => import("./CemeteryPlaceView"), { ssr: false });

/** Where the cemetery is: a pin and its boundary, which also gives the area. */
export default function CemeteryPlace({ cemetery, graves, canEdit }: { cemetery: CemeterySummary; graves: GraveSummary[]; canEdit: boolean }) {
  const t = useTranslations("cemeteries");
  const format = useFormatter();
  const router = useRouter();
  const [mode, setMode] = useState<"pin" | "boundary" | null>(null);
  const [corners, setCorners] = useState<Corner[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const { lat, lng, boundary } = cemetery;
  const pin = useMemo<Corner | null>(() => (lat != null && lng != null ? [lat, lng] : null), [lat, lng]);
  const located = useMemo(
    () => graves.flatMap((grave) => (grave.lat != null && grave.lng != null ? [{ id: grave.id, name: grave.name, at: [grave.lat, grave.lng] as Corner }] : [])),
    [graves],
  );
  const target = pin ?? boundaryCenter(boundary);

  const save = (values: Partial<CemeteryInput>) =>
    startTransition(async () => {
      setError(null);
      const result = await saveCemetery(cemetery.id, { ...inputOf(cemetery), ...values }).catch(() => ({ ok: false, error: "failed" }) as const);
      if (!result.ok) return setError(t(`errors.${result.error}`));
      setMode(null);
      router.refresh();
    });

  const tap = ([atLat, atLng]: Corner) => {
    const at: Corner = [Number(atLat.toFixed(7)), Number(atLng.toFixed(7))];
    if (mode === "pin") save({ lat: at[0], lng: at[1] });
    else setCorners((before) => (before.length < MAX_CORNERS ? [...before, at] : before));
  };

  const locate = () =>
    navigator.geolocation?.getCurrentPosition(
      ({ coords }) => save({ lat: Number(coords.latitude.toFixed(7)), lng: Number(coords.longitude.toFixed(7)) }),
      () => setError(t("errors.failed")),
      { enableHighAccuracy: true, timeout: 15000 },
    );

  const button = "btn min-h-11 gap-2 disabled:opacity-60";
  return (
    <section aria-labelledby="cemetery-place" className="space-y-3">
      <h2 id="cemetery-place" className="text-lg font-bold text-stone-900 dark:text-stone-100">
        {t("map")}
      </h2>
      <div className="h-80 overflow-hidden rounded-3xl border border-stone-200 sm:h-[26rem] dark:border-stone-700">
        <CemeteryPlaceView pin={pin} boundary={mode === "boundary" ? corners : boundary} graves={located} drawing={mode === "boundary"} onTap={mode && !pending ? tap : null} />
      </div>
      {mode && (
        <p role="status" className="text-base text-stone-700 dark:text-stone-200">
          {mode === "pin" ? t("pinHint") : corners.length >= 3 ? t("areaFromMap", { area: format.number(Math.round(boundaryArea(corners))) }) : t("drawHint")}
        </p>
      )}
      {error && (
        <p role="alert" className="text-base text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}
      {canEdit && !mode && <CoordinateInput disabled={pending} onFound={(at) => save(at)} />}
      <div className="flex flex-wrap gap-2">
        {mode === "boundary" && (
          <>
            <button
              type="button"
              disabled={corners.length < 3 || pending}
              onClick={() => {
                const center = pin ?? boundaryCenter(corners)!;
                save({ boundary: corners, lat: center[0], lng: center[1] });
              }}
              className="btn-primary min-h-11 disabled:opacity-60"
            >
              {t("finishDrawing")}
            </button>
            <button type="button" disabled={!corners.length} onClick={() => setCorners((before) => before.slice(0, -1))} className={button}>
              <ArrowCounterClockwise className="size-5" aria-hidden="true" />
              {t("undo")}
            </button>
          </>
        )}
        {mode && (
          <button type="button" onClick={() => setMode(null)} className={button}>
            {t("cancel")}
          </button>
        )}
        {canEdit && !mode && (
          <>
            <button
              type="button"
              onClick={() => {
                setCorners([]);
                setMode("boundary");
              }}
              className={button}
            >
              <PolygonIcon weight="duotone" className="size-5" aria-hidden="true" />
              {t("drawBoundary")}
            </button>
            <button type="button" onClick={() => setMode("pin")} className={button}>
              <MapPin weight="duotone" className="size-5" aria-hidden="true" />
              {t("pin")}
            </button>
            <button type="button" disabled={pending} onClick={locate} className={button}>
              <Crosshair weight="duotone" className="size-5" aria-hidden="true" />
              {t("useMine")}
            </button>
            {boundary.length > 0 && (
              <button type="button" disabled={pending} onClick={() => save({ boundary: [], area: null })} className={button}>
                <Trash weight="duotone" className="size-5" aria-hidden="true" />
                {t("clearBoundary")}
              </button>
            )}
          </>
        )}
        {target && !mode && (
          <a href={directionsUrl(...target)} target="_blank" rel="noopener noreferrer" className={button}>
            <NavigationArrow weight="duotone" className="size-5" aria-hidden="true" />
            {t("directions")}
          </a>
        )}
      </div>
    </section>
  );
}
