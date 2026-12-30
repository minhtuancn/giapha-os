"use client";

import { Image as Picture, MapPin, Trash } from "@phosphor-icons/react";
import SearchSelect from "@/components/SearchSelect";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useMemo, useRef, useState, useTransition } from "react";
import { removeSiteGrave, removeSitePhoto } from "@/app/actions/sites";
import { COLORS } from "@/components/graves/colors";
import MapWorld, { MapSwitch } from "@/components/graves/MapWorld";
import type { Corner } from "@/lib/graves/plan";
import { publicTombs, regionAt } from "@/lib/sites/tombs";
import type { PublicGrave, Site, SitePhoto } from "@/lib/sites/values";
import type { PublicArea } from "@/lib/sites/server";
import { toPlain } from "@/utils/plain";
import PhotoDialog from "./PhotoDialog";
import SitePhotos from "./SitePhotos";

const SiteMapView = dynamic(() => import("./SiteMapView"), { ssr: false });

const OUTSIDE = "#a8a29e";
const PAGE = 60;

/** Who rests in a cemetery: on the map and by name, a colour for each family; and the photos of the place. */
export default function SiteGraves({ site, areas, graves, photos, canRemove }: { site: Site; areas: PublicArea[]; graves: PublicGrave[]; photos: SitePhoto[]; canRemove: boolean }) {
  const t = useTranslations("sites");
  const tPhoto = useTranslations("sitePhotos");
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [family, setFamily] = useState("");
  const [most, setMost] = useState(PAGE);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [photoId, setPhotoId] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [solid, setSolid] = useState(false);
  const [pending, startTransition] = useTransition();
  const map = useRef<HTMLDivElement>(null);

  const families = useMemo(() => [...new Map(graves.flatMap((grave) => (grave.family ? [[grave.family.id, grave.family]] : []))).values()].sort((a, b) => a.name.localeCompare(b.name, "vi")), [graves]);
  const colorOf = useCallback((grave: PublicGrave) => (grave.family ? COLORS[families.findIndex(({ id }) => id === grave.family!.id) % COLORS.length] : OUTSIDE), [families]);
  const nameOf = (grave: PublicGrave) => grave.name ?? t("prepared");
  const graveById = useMemo(() => new Map(graves.map((grave) => [grave.id, grave])), [graves]);
  const shownOn = (photo: SitePhoto) => {
    const grave = photo.graveId ? graveById.get(photo.graveId) : undefined;
    return grave ? nameOf(grave) : null;
  };
  const photoOf = new Map([...photos].reverse().flatMap((photo) => (photo.graveId ? [[photo.graveId, photo] as const] : [])));
  const removePhoto = (photo: SitePhoto) => {
    if (!confirm(tPhoto("confirmRemove"))) return;
    startTransition(async () => {
      const result = await removeSitePhoto(site.id, photo.id).catch(() => ({ ok: false }));
      setFailed(!result.ok);
      setPhotoId(null);
      router.refresh();
    });
  };
  const wanted = toPlain(query).split(/\s+/).filter(Boolean);
  const shown = graves.filter((grave) => (!family || (grave.family?.id ?? "outside") === family) && wanted.every((word) => toPlain(nameOf(grave)).includes(word)));
  const dots = shown.flatMap((grave) => (grave.lat !== null && grave.lng !== null ? [{ id: grave.id, label: nameOf(grave), color: colorOf(grave), at: [grave.lat, grave.lng] as Corner, tomb: grave.tomb }] : []));

  const allParts = useMemo(
    () =>
      areas.map(({ id, familyId, family: label, boundary }) => {
        const index = families.findIndex((one) => one.id === familyId);
        return { id, familyId, label, boundary, color: index < 0 ? OUTSIDE : COLORS[index % COLORS.length] };
      }),
    [areas, families],
  );
  const parts = allParts.filter(({ familyId }) => !family || familyId === family);

  // In 3D everybody is there; the search leads to one of them.
  const prepared = t("prepared");
  const drawing = useMemo(() => ({ boundary: site.boundary, shapes: site.drawing }), [site.boundary, site.drawing]);
  const tombs = useMemo(() => publicTombs(graves, site.kind, colorOf, prepared), [graves, site.kind, colorOf, prepared]);
  const canBuild = drawing.boundary.length > 0 || drawing.shapes.length > 0 || tombs.length > 0;

  const remove = (id: string) => {
    if (!confirm(t("confirmRemoveGrave"))) return;
    startTransition(async () => {
      await removeSiteGrave(site.id, id).catch(() => null);
      router.refresh();
    });
  };

  const spots = photos.flatMap((photo) => (photo.lat !== null && photo.lng !== null ? [{ id: photo.id, label: shownOn(photo) ?? (photo.caption || tPhoto("photo")), at: [photo.lat, photo.lng] as Corner }] : []));
  const open = photos.find(({ id }) => id === photoId);

  return (
    <>
    <section aria-labelledby="site-graves" className="space-y-4">
      <h2 id="site-graves" className="text-lg font-bold text-stone-900 dark:text-stone-100">
        {t("whoRests", { count: graves.length })}
      </h2>
      {canBuild && <MapSwitch solid={solid} onChange={setSolid} />}
      <div ref={map} className="h-96 scroll-mt-4 overflow-hidden rounded-3xl border border-stone-200 sm:h-[32rem] dark:border-stone-700">
        {solid ? (
          <MapWorld title={site.name} region={regionAt(site.lat ?? 21)} drawing={drawing} tombs={tombs} edges={allParts} selectedId={selectedId} onSelect={setSelectedId} />
        ) : (
          <SiteMapView site={site} areas={parts} dots={dots} photos={spots} selectedId={selectedId} onSelect={setSelectedId} onPhoto={setPhotoId} />
        )}
      </div>
      {graves.length > 0 && (
        <div className="flex flex-wrap gap-3">
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} aria-label={t("searchName")} placeholder={t("searchName")} className="input-base min-h-11 w-full text-base sm:max-w-sm" />
          {families.length > 0 && (
            <SearchSelect
              label={t("family")}
              value={family}
              onChange={setFamily}
              options={[...families.map(({ id, name }) => ({ value: id, label: name })), ...(graves.some((grave) => !grave.family) ? [{ value: "outside", label: t("noFamily") }] : [])]}
              empty={t("allFamilies")}
              className="input-base min-h-11 w-full text-base sm:w-auto sm:max-w-sm"
            />
          )}
        </div>
      )}
      {shown.length === 0 && <p className="text-base text-stone-600 dark:text-stone-300">{t(graves.length ? "nobodyFound" : "noGraves")}</p>}
      <ul className="grid gap-2 md:grid-cols-2">
        {shown.slice(0, most).map((grave) => (
          <li key={grave.id} className="flex items-start gap-3 rounded-2xl border border-stone-200 bg-white p-4 dark:border-stone-700 dark:bg-stone-900">
            <span className="mt-1.5 size-3.5 shrink-0 rounded-full" style={{ backgroundColor: colorOf(grave) }} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="text-base font-semibold break-words text-stone-900 dark:text-stone-100">
                {grave.memorial ? (
                  <Link href={`/memorial/${grave.memorial}`} className="hover:underline">
                    {nameOf(grave)}
                  </Link>
                ) : (
                  nameOf(grave)
                )}
              </p>
              <p className="text-sm text-stone-600 dark:text-stone-300">
                {[(grave.birthYear || grave.deathYear) && `${grave.birthYear ?? "?"} – ${grave.deathYear ?? "?"}`, grave.family?.name ?? t("noFamily")].filter(Boolean).join(" · ")}
              </p>
              {grave.note && <p className="mt-1 text-sm break-words text-stone-600 dark:text-stone-300">{grave.note}</p>}
            </div>
            {photoOf.has(grave.id) && (
              <button type="button" onClick={() => setPhotoId(photoOf.get(grave.id)!.id)} aria-label={tPhoto("ofGrave", { name: nameOf(grave) })} className="btn min-h-11 min-w-11 shrink-0 px-2">
                <Picture weight="duotone" className="size-5" aria-hidden="true" />
              </button>
            )}
            {grave.lat !== null && (
              <button
                type="button"
                onClick={() => {
                  setSelectedId(grave.id);
                  map.current?.scrollIntoView({ block: "start" });
                }}
                aria-label={t(solid ? "showIn3d" : "showOnMap", { name: nameOf(grave) })}
                className="btn min-h-11 min-w-11 shrink-0 px-2"
              >
                <MapPin weight="duotone" className="size-5" aria-hidden="true" />
              </button>
            )}
            {canRemove && !grave.family && (
              <button type="button" disabled={pending} onClick={() => remove(grave.id)} aria-label={t("removeGrave", { name: nameOf(grave) })} className="btn min-h-11 min-w-11 shrink-0 px-2 text-rose-700 disabled:opacity-60 dark:text-rose-300">
                <Trash weight="duotone" className="size-5" aria-hidden="true" />
              </button>
            )}
          </li>
        ))}
      </ul>
      {shown.length > most && (
        <button type="button" onClick={() => setMost(most + PAGE)} className="btn min-h-11">
          {t("more", { count: shown.length - most })}
        </button>
      )}
    </section>
    <SitePhotos photos={photos} nameOf={shownOn} onOpen={setPhotoId} />
    {failed && (
      <p role="alert" className="text-base text-rose-700 dark:text-rose-300">
        {t("errors.failed")}
      </p>
    )}
    {open && <PhotoDialog photos={photos} openId={open.id} nameOf={shownOn} onOpen={setPhotoId} onRemove={open.mine || canRemove ? removePhoto : undefined} />}
    </>
  );
}
