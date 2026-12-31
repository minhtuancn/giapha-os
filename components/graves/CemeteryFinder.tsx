"use client";

import { Crosshair, MagnifyingGlass, NavigationArrow, Plus } from "@phosphor-icons/react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { type FormEvent, useId, useRef, useState, useTransition } from "react";
import { saveCemetery } from "@/app/actions/cemeteries";
import { directionsUrl } from "@/lib/graves/format";
import { CEMETERY_KINDS, type CemeteryKind } from "@/lib/graves/overview";
import type { Region } from "@/lib/graves/tomb";
import type { CemeterySearch, ListedCemetery } from "@/lib/places/cemeteries";
import { findHere } from "@/lib/places/here";
import { customFetch } from "@/utils/api/fetch";
import { NEW_CEMETERY } from "./cemeteryInput";

const CemeteryFinderMap = dynamic(() => import("./CemeteryFinderMap"), { ssr: false });

/** Gates and walls as they are built there. */
const regionAt = (lat: number): Region => (lat > 18.3 ? "north" : lat > 11.6 ? "central" : "south");

/** Finds a cemetery that is on the open map, by its name or near a hometown, and takes it over. */
export default function CemeteryFinder({ canEdit }: { canEdit: boolean }) {
  const t = useTranslations("cemeteryFinder");
  const tCemetery = useTranslations("cemeteries");
  const format = useFormatter();
  const router = useRouter();
  const id = useId();
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<CemeteryKind | "">("");
  const [found, setFound] = useState<CemeterySearch | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [pending, startTransition] = useTransition();
  const asked = useRef(0);
  const items = useRef<Array<HTMLLIElement | null>>([]);

  const search = async (wanted: { q?: string; at?: string; kind: string }) => {
    const turn = ++asked.current;
    setSearching(true);
    setError(null);
    const params = new URLSearchParams(Object.entries(wanted).filter(([, value]) => value) as [string, string][]);
    const response = await customFetch(`/api/v1/places/cemeteries?${params}`).catch(() => null);
    const result: CemeterySearch | null = response?.ok ? await response.json().catch(() => null) : null;
    if (turn !== asked.current) return;
    setSearching(false);
    if (result) setFound(result);
    else setError(t("failed"));
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (query.trim()) void search({ q: query, kind });
  };

  const nearMe = () => {
    // A district is near enough here: the first answer will do.
    findHere(undefined, 8_000)
      .then(({ lat, lng }) => {
        setQuery("");
        void search({ at: `${lat.toFixed(6)},${lng.toFixed(6)}`, kind });
      })
      .catch(() => setError(t("noLocation")));
  };

  const adopt = (place: ListedCemetery) =>
    startTransition(async () => {
      setError(null);
      const { name, address, kind, lat, lng, approximate, area, outline } = place;
      // What the open map draws comes along: the outline, or at least the area.
      const drawn = { area: outline.length >= 3 ? null : area, boundary: outline };
      const result = await saveCemetery(null, { ...NEW_CEMETERY, ...drawn, name, address, kind, ...(!approximate && { lat, lng }), region: regionAt(lat) }).catch(() => ({ ok: false, error: "failed" }) as const);
      if (result.ok) router.push(`/dashboard/cemeteries/${result.id}`);
      else setError(tCemetery(`errors.${result.error}`));
    });

  return (
    <section aria-labelledby={`${id}-title`} className="space-y-4 rounded-3xl border border-stone-200 bg-white p-5 sm:p-6 dark:border-stone-700 dark:bg-stone-900">
      <div>
        <h2 id={`${id}-title`} className="text-lg font-bold text-stone-900 dark:text-stone-100">
          {t("title")}
        </h2>
        <p className="mt-1 text-base text-stone-600 dark:text-stone-300">{t("description")}</p>
      </div>
      <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-[1_1_16rem]">
          <label htmlFor={`${id}-query`} className="mb-1 block text-sm font-semibold text-stone-700 dark:text-stone-200">
            {t("query")}
          </label>
          <input
            id={`${id}-query`}
            type="search"
            autoComplete="off"
            maxLength={200}
            value={query}
            placeholder={t("placeholder")}
            onChange={(event) => setQuery(event.target.value)}
            className="input-base min-h-11 w-full text-base"
          />
        </div>
        <div className="flex-[1_1_12rem] sm:flex-none">
          <label htmlFor={`${id}-kind`} className="mb-1 block text-sm font-semibold text-stone-700 dark:text-stone-200">
            {tCemetery("kind")}
          </label>
          <select id={`${id}-kind`} value={kind} onChange={(event) => setKind(event.target.value as CemeteryKind | "")} className="input-base min-h-11 w-full text-base">
            <option value="">{t("anyKind")}</option>
            {CEMETERY_KINDS.map((value) => (
              <option key={value} value={value}>
                {tCemetery(`kinds.${value}`)}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" disabled={searching || !query.trim()} className="btn-primary min-h-11 gap-2 disabled:opacity-60">
          <MagnifyingGlass weight="bold" className="size-4" aria-hidden="true" />
          {t(searching ? "searching" : "search")}
        </button>
        <button type="button" disabled={searching} onClick={nearMe} className="btn min-h-11 gap-2 disabled:opacity-60">
          <Crosshair weight="duotone" className="size-5" aria-hidden="true" />
          {t("nearMe")}
        </button>
      </form>
      {error && (
        <p role="alert" className="text-base text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}
      {found && (
        <>
          <p role="status" className="text-base text-stone-700 dark:text-stone-200">
            {found.cemeteries.length === 0 ? t("nothing") : found.near ? t("nearPlace", { place: found.near }) : t("count", { count: found.cemeteries.length })}
          </p>
          {found.cemeteries.length > 0 && (
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="h-72 overflow-hidden rounded-2xl border border-stone-200 lg:h-[28rem] dark:border-stone-700">
                <CemeteryFinderMap places={found.cemeteries} origin={found.at} onSelect={(index) => items.current[index]?.scrollIntoView({ block: "nearest", behavior: "smooth" })} />
              </div>
              <ol className="divide-y divide-stone-200 overflow-y-auto lg:max-h-[28rem] dark:divide-stone-700">
                {found.cemeteries.map((place, index) => (
                  <li
                    key={`${place.name} ${place.lat}`}
                    ref={(element) => {
                      items.current[index] = element;
                    }}
                    className="py-3 first:pt-0"
                  >
                    <p className="text-base font-semibold text-stone-900 dark:text-stone-100">
                      {index + 1}. {place.name}
                    </p>
                    <p className="text-sm text-stone-600 dark:text-stone-300">
                      {[tCemetery(`kinds.${place.kind}`), place.address, place.area && t("area", { hectares: format.number(place.area / 10_000, { maximumFractionDigits: place.area < 10_000 ? 2 : 1 }) }), !place.approximate && place.km !== null && t("away", { km: format.number(place.km) })].filter(Boolean).join(" · ")}
                    </p>
                    {place.approximate && <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">{t("approximate")}</p>}
                    <div className="mt-2 flex flex-wrap gap-2">
                      {canEdit && (
                        <button type="button" disabled={pending} onClick={() => adopt(place)} className="btn min-h-11 gap-2 disabled:opacity-60">
                          <Plus weight="bold" className="size-4" aria-hidden="true" />
                          {t("adopt")}
                        </button>
                      )}
                      {place.source && (
                        <a href={place.source} target="_blank" rel="noopener noreferrer" className="btn min-h-11">
                          {t("onOpenMap")}
                        </a>
                      )}
                      {!place.approximate && (
                        <a href={directionsUrl(place.lat, place.lng)} target="_blank" rel="noopener noreferrer" className="btn min-h-11 gap-2">
                          <NavigationArrow weight="duotone" className="size-5" aria-hidden="true" />
                          {tCemetery("directions")}
                        </a>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </>
      )}
      <p className="text-sm text-stone-600 dark:text-stone-300">
        {t("source")}{" "}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="font-semibold text-teal-800 underline dark:text-teal-300">
          OpenStreetMap
        </a>
        {". "}
        {t("martyrSearch")}{" "}
        <a href="https://thongtinlietsi.gov.vn" target="_blank" rel="noopener noreferrer" className="font-semibold text-teal-800 underline dark:text-teal-300">
          thongtinlietsi.gov.vn
        </a>
      </p>
    </section>
  );
}
