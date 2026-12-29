"use client";

import { ArrowLeft, ArrowRight, GoogleLogo, NavigationArrow, Trash, X } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { type KeyboardEvent, useEffect, useRef } from "react";
import PanoramaViewer from "@/components/graves/PanoramaViewer";
import { directionsUrl, formatDay, streetViewUrl } from "@/lib/graves/format";
import type { SitePhoto } from "@/lib/sites/values";

interface PhotoDialogProps {
  photos: SitePhoto[];
  openId: string;
  /** Whose tomb a photo shows, or null. */
  nameOf: (photo: SitePhoto) => string | null;
  onOpen: (id: string | null) => void;
  onRemove?: (photo: SitePhoto) => void;
}

const round = "flex size-12 shrink-0 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/30 disabled:invisible";

/** One photo over the whole screen, with the others a step away. */
export default function PhotoDialog({ photos, openId, nameOf, onOpen, onRemove }: PhotoDialogProps) {
  const t = useTranslations("sitePhotos");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const index = photos.findIndex(({ id }) => id === openId);
  const photo = photos[index];
  const isOpen = photo !== undefined;
  useEffect(() => {
    if (isOpen && !dialogRef.current?.open) dialogRef.current?.showModal();
  }, [isOpen]);
  if (!photo) return null;

  const step = (by: number) => photos[index + by] && onOpen(photos[index + by].id);
  const keys = (event: KeyboardEvent) => {
    // The arrows turn a 360 photo.
    if (photo.panorama) return;
    if (event.key === "ArrowLeft") step(-1);
    if (event.key === "ArrowRight") step(1);
  };
  const about = [nameOf(photo), photo.caption, photo.takenOn && t("takenOn", { day: formatDay(photo.takenOn) })].filter(Boolean);
  return (
    <dialog ref={dialogRef} aria-label={photo.caption || t("photo")} onKeyDown={keys} onClose={() => onOpen(null)} className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none bg-stone-950/95 p-0 text-white">
      <div className="flex h-full flex-col gap-3 p-3">
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 text-base">{index + 1} / {photos.length}</p>
          <button type="button" onClick={() => dialogRef.current?.close()} aria-label={t("close")} className={round}>
            <X weight="bold" className="size-6" aria-hidden="true" />
          </button>
        </div>
        <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden">
          {photo.panorama ? (
            <div className="h-full w-full">
              <PanoramaViewer key={photo.id} imageUrl={photo.url} height="100%" />
            </div>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- shown at its own size, from our own storage
            <img src={photo.url} alt={about[0] || t("photo")} className="max-h-full max-w-full object-contain" />
          )}
        </div>
        {about.length > 0 && <p className="text-center text-base break-words">{about.join(" · ")}</p>}
        <div className="flex items-center justify-between gap-2">
          <button type="button" disabled={index === 0} onClick={() => step(-1)} aria-label={t("previous")} className={round}>
            <ArrowLeft weight="bold" className="size-6" aria-hidden="true" />
          </button>
          <div className="flex flex-wrap justify-center gap-2">
            {photo.lat !== null && photo.lng !== null && (
              <>
                <a href={directionsUrl(photo.lat, photo.lng)} target="_blank" rel="noopener noreferrer" className="btn min-h-11 gap-2">
                  <NavigationArrow weight="duotone" className="size-5" aria-hidden="true" />
                  {t("directions")}
                </a>
                <a href={streetViewUrl(photo.lat, photo.lng)} target="_blank" rel="noopener noreferrer" className="btn min-h-11 gap-2">
                  <GoogleLogo weight="duotone" className="size-5" aria-hidden="true" />
                  {t("google360")}
                </a>
              </>
            )}
            {onRemove && (
              <button type="button" onClick={() => onRemove(photo)} className="btn min-h-11 gap-2 text-rose-700 dark:text-rose-300">
                <Trash weight="duotone" className="size-5" aria-hidden="true" />
                {t("remove")}
              </button>
            )}
          </div>
          <button type="button" disabled={index === photos.length - 1} onClick={() => step(1)} aria-label={t("next")} className={round}>
            <ArrowRight weight="bold" className="size-6" aria-hidden="true" />
          </button>
        </div>
      </div>
    </dialog>
  );
}
