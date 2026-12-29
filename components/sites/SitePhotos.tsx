"use client";

import { CubeFocus } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { SitePhoto } from "@/lib/sites/values";

const PAGE = 24;

/** The photos of a cemetery, side by side. */
export default function SitePhotos({ photos, nameOf, onOpen }: { photos: SitePhoto[]; nameOf: (photo: SitePhoto) => string | null; onOpen: (id: string) => void }) {
  const t = useTranslations("sitePhotos");
  const [most, setMost] = useState(PAGE);
  if (photos.length === 0) return null;
  return (
    <section aria-labelledby="site-photos" className="space-y-4">
      <h2 id="site-photos" className="text-lg font-bold text-stone-900 dark:text-stone-100">
        {t("title", { count: photos.length })}
      </h2>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {photos.slice(0, most).map((photo) => {
          const label = nameOf(photo) ?? photo.caption;
          return (
            <li key={photo.id}>
              <button type="button" onClick={() => onOpen(photo.id)} aria-label={t("open", { name: label || t("photo") })} className="group block w-full text-left">
                <span className="relative block aspect-4/3 overflow-hidden rounded-2xl bg-stone-200 dark:bg-stone-800">
                  {/* eslint-disable-next-line @next/next/no-img-element -- from our own storage, already made small */}
                  <img src={photo.url} alt="" loading="lazy" className="size-full object-cover transition-transform group-hover:scale-105" />
                  {photo.panorama && (
                    <span className="absolute top-2 left-2 flex items-center gap-1 rounded-full bg-stone-950/70 px-2.5 py-1 text-sm font-semibold text-white">
                      <CubeFocus weight="duotone" className="size-4" aria-hidden="true" />
                      360°
                    </span>
                  )}
                </span>
                {label && <span className="mt-1 line-clamp-2 block text-sm text-stone-700 dark:text-stone-200">{label}</span>}
              </button>
            </li>
          );
        })}
      </ul>
      {photos.length > most && (
        <button type="button" onClick={() => setMost(most + PAGE)} className="btn min-h-11">
          {t("more", { count: photos.length - most })}
        </button>
      )}
    </section>
  );
}
