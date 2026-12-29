"use client";

import { MapPinArea } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { takeInGraves } from "@/app/actions/cemeteries";
import { linkToSite, takeSite } from "@/app/actions/sites";
import type { FoundPlace } from "@/lib/graves/found";

async function settle({ into, id, area, graves }: FoundPlace): Promise<boolean> {
  if (into === "link") return (await linkToSite(area!.id, id)).ok;
  let cemeteryId = id;
  if (into === "site") {
    const taken = await takeSite(id);
    if (!taken.ok) return false;
    cemeteryId = taken.id;
  }
  return (await takeInGraves(cemeteryId, graves.map((grave) => grave.id))).ok;
}

/** Graves that stand inside a cemetery on the map, though their record does not say so. */
export default function PlaceSuggestions({ places }: { places: FoundPlace[] }) {
  const t = useTranslations("mapDrawing");
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  if (!places.length) return null;
  return (
    <section aria-labelledby="found-places" className="rounded-3xl border border-amber-300 bg-amber-50 p-5 dark:border-amber-700 dark:bg-amber-950/40">
      <h2 id="found-places" className="flex items-center gap-2 text-lg font-bold text-stone-900 dark:text-stone-100">
        <MapPinArea weight="duotone" className="size-6 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />
        {t("found.title")}
      </h2>
      <ul className="mt-3 space-y-4">
        {places.map((place) => (
          <li key={`${place.into}-${place.id}-${place.area?.id ?? ""}`} className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1 basis-64 text-base text-stone-800 dark:text-stone-100">
              <p className="break-words">
                {place.area ? t("found.area", { area: place.area.name, name: place.name }) : t("found.graves", { graves: place.graves.map(({ name, written }) => (written ? `${name} (${written})` : name)).join(", "), name: place.name })}
              </p>
              {place.into !== "cemetery" && <p className="mt-1 text-sm text-stone-700 dark:text-stone-200">{t("found.public")}</p>}
            </div>
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  const ok = await settle(place).catch(() => false);
                  setFailed(!ok);
                  if (ok) router.refresh();
                })
              }
              className="btn-primary min-h-11 disabled:opacity-60"
            >
              {t(place.area ? "found.link" : "found.takeIn")}
            </button>
          </li>
        ))}
      </ul>
      {failed && (
        <p role="alert" className="mt-3 text-base text-rose-700 dark:text-rose-300">
          {t("failed")}
        </p>
      )}
    </section>
  );
}
