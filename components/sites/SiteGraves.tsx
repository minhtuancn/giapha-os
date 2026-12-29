"use client";

import { MapPin, Trash } from "@phosphor-icons/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useMemo, useRef, useState, useTransition } from "react";
import { removeSiteGrave } from "@/app/actions/sites";
import { COLORS } from "@/components/graves/colors";
import type { Corner } from "@/lib/graves/plan";
import type { PublicGrave, Site } from "@/lib/sites/values";
import type { PublicArea } from "@/lib/sites/server";
import { toPlain } from "./plain";

const SiteMapView = dynamic(() => import("./SiteMapView"), { ssr: false });

const OUTSIDE = "#a8a29e";
const PAGE = 60;

/** Who rests in a cemetery: on the map and by name, a colour for each family. */
export default function SiteGraves({ site, areas, graves, canRemove }: { site: Site; areas: PublicArea[]; graves: PublicGrave[]; canRemove: boolean }) {
  const t = useTranslations("sites");
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [family, setFamily] = useState("");
  const [most, setMost] = useState(PAGE);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const map = useRef<HTMLDivElement>(null);

  const families = useMemo(() => [...new Map(graves.flatMap((grave) => (grave.family ? [[grave.family.id, grave.family]] : []))).values()].sort((a, b) => a.name.localeCompare(b.name, "vi")), [graves]);
  const colorOf = (grave: PublicGrave) => (grave.family ? COLORS[families.findIndex(({ id }) => id === grave.family!.id) % COLORS.length] : OUTSIDE);
  const nameOf = (grave: PublicGrave) => grave.name ?? t("prepared");
  const wanted = toPlain(query).split(/\s+/).filter(Boolean);
  const shown = graves.filter((grave) => (!family || (grave.family?.id ?? "outside") === family) && wanted.every((word) => toPlain(nameOf(grave)).includes(word)));
  const dots = shown.flatMap((grave) => (grave.lat !== null && grave.lng !== null ? [{ id: grave.id, label: nameOf(grave), color: colorOf(grave), at: [grave.lat, grave.lng] as Corner, tomb: grave.tomb }] : []));

  const parts = areas
    .filter(({ familyId }) => !family || familyId === family)
    .map(({ id, familyId, family: label, boundary }) => {
      const index = families.findIndex((one) => one.id === familyId);
      return { id, label, boundary, color: index < 0 ? OUTSIDE : COLORS[index % COLORS.length] };
    });

  const remove = (id: string) => {
    if (!confirm(t("confirmRemoveGrave"))) return;
    startTransition(async () => {
      await removeSiteGrave(site.id, id).catch(() => null);
      router.refresh();
    });
  };

  return (
    <section aria-labelledby="site-graves" className="space-y-4">
      <h2 id="site-graves" className="text-lg font-bold text-stone-900 dark:text-stone-100">
        {t("whoRests", { count: graves.length })}
      </h2>
      <div ref={map} className="h-96 scroll-mt-4 overflow-hidden rounded-3xl border border-stone-200 sm:h-[32rem] dark:border-stone-700">
        <SiteMapView site={site} areas={parts} dots={dots} selectedId={selectedId} onSelect={setSelectedId} />
      </div>
      {graves.length > 0 && (
        <div className="flex flex-wrap gap-3">
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} aria-label={t("searchName")} placeholder={t("searchName")} className="input-base min-h-11 w-full text-base sm:max-w-sm" />
          {families.length > 0 && (
            <select value={family} onChange={(event) => setFamily(event.target.value)} aria-label={t("family")} className="input-base min-h-11 w-full text-base sm:w-auto sm:max-w-sm">
              <option value="">{t("allFamilies")}</option>
              {families.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
              {graves.some((grave) => !grave.family) && <option value="outside">{t("noFamily")}</option>}
            </select>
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
            {grave.lat !== null && (
              <button
                type="button"
                onClick={() => {
                  setSelectedId(grave.id);
                  map.current?.scrollIntoView({ block: "start" });
                }}
                aria-label={t("showOnMap", { name: nameOf(grave) })}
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
  );
}
