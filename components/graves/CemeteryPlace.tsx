"use client";

import { Crosshair, MapPin, GoogleLogo, NavigationArrow, PencilRuler } from "@phosphor-icons/react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useMemo, useState, useTransition } from "react";
import CoordinateInput from "@/components/CoordinateInput";
import { type CemeteryInput, saveCemetery, saveDrawing } from "@/app/actions/cemeteries";
import { directionsUrl, streetViewUrl } from "@/lib/graves/format";
import type { CemeterySummary, GraveSummary } from "@/lib/graves/overview";
import { layoutPlan, placeTombs, planInUse } from "@/lib/graves/cemetery";
import type { Drawing } from "@/lib/graves/drawing";
import { boundaryCenter, type Corner } from "@/lib/graves/plan";
import { sharedTombs, tombSize } from "@/lib/graves/tomb";
import type { WorldTomb } from "@/lib/graves/world";
import { COLORS } from "./colors";
import MapEditor from "./MapEditor";
import MapWorld, { MapSwitch } from "./MapWorld";
import { inputOf } from "./cemeteryInput";

const CemeteryPlaceView = dynamic(() => import("./CemeteryPlaceView"), { ssr: false });

/** Where the cemetery is: a pin and its boundary, which also gives the area. */
export default function CemeteryPlace({ cemetery, graves, canEdit, shared }: { cemetery: CemeterySummary; graves: GraveSummary[]; canEdit: boolean; shared: Drawing | null }) {
  const t = useTranslations("cemeteries");
  const tDrawing = useTranslations("mapDrawing");
  const tPhoto = useTranslations("sitePhotos");
  const router = useRouter();
  const [mode, setMode] = useState<"pin" | "drawing" | null>(null);
  const [solid, setSolid] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const { lat, lng, boundary, design } = cemetery;
  const drawing = useMemo<Drawing>(() => ({ boundary, shapes: cemetery.drawing }), [boundary, cemetery.drawing]);
  const pin = useMemo<Corner | null>(() => (lat != null && lng != null ? [lat, lng] : null), [lat, lng]);
  const located = useMemo(
    () =>
      graves.flatMap((grave) =>
        grave.lat != null && grave.lng != null
          ? [{ id: grave.id, name: grave.name, at: [grave.lat, grave.lng] as Corner, tomb: grave.facing === null ? null : { ...tombSize({ ...grave, roof: false }), facing: grave.facing } }]
          : [],
      ),
    [graves],
  );
  const standing = useMemo(() => {
    const hosts = sharedTombs(graves);
    // Its place on the plan is all that is asked for, so the words on the stone may stay out.
    const placed = placeTombs(graves, cemetery.kind === "martyrs", () => "");
    const plan = planInUse(cemetery.plan, design, graves);
    const layout = plan && layoutPlan(plan, placed, 0, design);
    return {
      tombs: placed.map((tomb) => {
        const own = graves.find(({ id }) => id === tomb.id)!;
        const { width, length } = tombSize(tomb);
        return {
          id: own.id,
          name: graves.filter(({ id }) => hosts.get(id) === own.id).map(({ name }) => name).join(", "),
          at: own.lat != null && own.lng != null ? ([own.lat, own.lng] as Corner) : null,
          facing: own.facing,
          width,
          length,
        };
      }),
      planned: layout && { width: layout.width, length: layout.depth, facing: design.facing, spots: layout.spots.map(({ tomb, x, z }) => ({ id: tomb.id, x, z })) },
    };
  }, [graves, cemetery.kind, cemetery.plan, design]);
  const tGrave = useTranslations("graveCare");
  /** The whole shared cemetery around the part of the family. */
  const around = useMemo<Drawing>(
    () => ({ boundary: shared?.boundary.length ? shared.boundary : boundary, shapes: [...(shared?.shapes ?? []), ...cemetery.drawing] }),
    [shared, boundary, cemetery.drawing],
  );
  const edges = useMemo(() => (shared?.boundary.length && boundary.length ? [{ id: cemetery.id, color: COLORS[0], boundary }] : []), [shared, boundary, cemetery.id]);
  const built = useMemo<WorldTomb[]>(() => {
    const stones = new Map(placeTombs(graves, cemetery.kind === "martyrs", tGrave).map((tomb) => [tomb.id, tomb]));
    const hosts = sharedTombs(graves);
    return standing.tombs.flatMap(({ at: written, ...own }) => {
      const tomb = stones.get(own.id);
      // A couple lies in one place, whichever of them it was written down for.
      const beside = graves.find(({ id, lat, lng }) => hosts.get(id) === own.id && lat != null && lng != null);
      const at = written ?? (beside ? ([beside.lat, beside.lng] as Corner) : null);
      return at && tomb ? [{ ...own, at, tomb, label: own.name, about: tomb.lines.filter(Boolean).slice(0, 2).join(" · "), color: COLORS[0], href: `/dashboard/graves/${own.id}`, people: [own.id] }] : [];
    });
  }, [standing, graves, cemetery.kind, tGrave]);
  const canBuild = around.boundary.length > 0 || around.shapes.length > 0 || built.length > 0;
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
    save({ lat: at[0], lng: at[1] });
  };

  const locate = () =>
    navigator.geolocation?.getCurrentPosition(
      ({ coords }) => save({ lat: Number(coords.latitude.toFixed(7)), lng: Number(coords.longitude.toFixed(7)) }),
      () => setError(t("errors.failed")),
      { enableHighAccuracy: true, timeout: 15000 },
    );

  const button = "btn min-h-11 gap-2 disabled:opacity-60";
  if (mode === "drawing")
    return (
      <MapEditor
        start={drawing}
        center={target}
        tombs={standing.tombs}
        backdrop={shared}
        planned={standing.planned}
        area={{ facing: design.facing ?? undefined, width: design.width ?? undefined, length: design.depth ?? undefined }}
        onSave={async (change, moved) => {
          const result = await saveDrawing(cemetery.id, change, moved.map(({ id, at, facing }) => ({ graveId: id, at: at!, facing: facing ?? design.facing ?? 180 })));
          if (!result.ok) return t(`errors.${result.error}`);
          setMode(null);
          router.refresh();
          return null;
        }}
        onClose={() => setMode(null)}
      />
    );
  return (
    <section aria-labelledby="cemetery-place" className="space-y-3">
      <h2 id="cemetery-place" className="text-lg font-bold text-stone-900 dark:text-stone-100">
        {t("map")}
      </h2>
      {canBuild && !mode && <MapSwitch solid={solid} onChange={setSolid} />}
      <div className={`${solid && !mode ? "h-[60dvh] min-h-96" : "h-80 sm:h-[26rem]"} overflow-hidden rounded-3xl border border-stone-200 dark:border-stone-700`}>
        {solid && !mode ? (
          <MapWorld title={cemetery.name} region={cemetery.region} drawing={around} tombs={built} edges={edges} usualFacing={design.facing ?? undefined} selectedId={selectedId} onSelect={setSelectedId} />
        ) : (
          <CemeteryPlaceView pin={pin} drawing={drawing} backdrop={shared} graves={located} onTap={mode && !pending ? tap : null} />
        )}
      </div>
      {mode && (
        <p role="status" className="text-base text-stone-700 dark:text-stone-200">
          {t("pinHint")}
        </p>
      )}
      {error && (
        <p role="alert" className="text-base text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}
      {canEdit && !mode && <CoordinateInput disabled={pending} onFound={(at) => save(at)} />}
      <div className="flex flex-wrap gap-2">
        {mode && (
          <button type="button" onClick={() => setMode(null)} className={button}>
            {t("cancel")}
          </button>
        )}
        {canEdit && !mode && (
          <>
            <button type="button" onClick={() => setMode("drawing")} className="btn-primary min-h-11 gap-2">
              <PencilRuler weight="duotone" className="size-5" aria-hidden="true" />
              {tDrawing("open")}
            </button>
            <button type="button" onClick={() => setMode("pin")} className={button}>
              <MapPin weight="duotone" className="size-5" aria-hidden="true" />
              {t("pin")}
            </button>
            <button type="button" disabled={pending} onClick={locate} className={button}>
              <Crosshair weight="duotone" className="size-5" aria-hidden="true" />
              {t("useMine")}
            </button>
          </>
        )}
        {target && !mode && (
          <a href={directionsUrl(...target)} target="_blank" rel="noopener noreferrer" className={button}>
            <NavigationArrow weight="duotone" className="size-5" aria-hidden="true" />
            {t("directions")}
          </a>
        )}
        {target && !mode && (
          <a href={streetViewUrl(...target)} target="_blank" rel="noopener noreferrer" className={button}>
            <GoogleLogo weight="duotone" className="size-5" aria-hidden="true" />
            {tPhoto("google360")}
          </a>
        )}
      </div>
    </section>
  );
}
