"use client";

import { ListMagnifyingGlass, MapPin } from "@phosphor-icons/react";
import SearchSelect from "@/components/SearchSelect";
import { useTranslations } from "next-intl";
import { type KeyboardEvent, useEffect, useId, useRef, useState } from "react";
import { detailOf } from "@/lib/places/address";
import type { PlaceMatch } from "@/lib/places/vietnam";
import type { Province, Ward } from "@/types";
import { customFetch } from "@/utils/api/fetch";

interface Props {
  id?: string;
  /** Names the field where no label points at it. */
  label?: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
  placeholder?: string;
  maxLength?: number;
}

async function load<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await customFetch(url, { signal });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

/** Province and commune picked from the two complete lists. */
function PlaceLists({ value, onChange, className }: { value: string; onChange: (value: string) => void; className: string }) {
  const t = useTranslations("placeInput");
  const [provinces, setProvinces] = useState<Province[] | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [list, setList] = useState<{ province: number; wards: Ward[] } | null>(null);
  const [failed, setFailed] = useState(false);

  const parts = value.split(",").map((part) => part.trim());
  const province = picked ?? provinces?.find(({ name }) => name === parts[parts.length - 1])?.id ?? null;
  const wards = list && list.province === province ? list.wards : null;
  const ward = wards?.find(({ name }) => name === parts[parts.length - 2])?.id ?? "";

  useEffect(() => {
    load<Province[]>("/api/v1/provinces").then(setProvinces, () => setFailed(true));
  }, []);

  useEffect(() => {
    if (province === null) return;
    const request = new AbortController();
    load<Ward[]>(`/api/v1/wards?province_id=${province}`, request.signal).then(
      (found) => setList({ province, wards: found }),
      () => !request.signal.aborted && setFailed(true),
    );
    return () => request.abort();
  }, [province]);

  const write = (...units: (string | undefined)[]) => onChange([detailOf(value), ...units].filter(Boolean).join(", "));
  const provinceName = (id: number | null) => provinces?.find((item) => item.id === id)?.name;

  if (failed) return <p role="alert" className="mt-2 text-sm text-rose-700 dark:text-rose-300">{t("failed")}</p>;
  return (
    <div className="mt-2 grid gap-2 sm:grid-cols-2">
      <SearchSelect
        label={t("province")}
        value={province === null ? "" : String(province)}
        disabled={!provinces}
        options={(provinces ?? []).map(({ id, name }) => ({ value: String(id), label: name }))}
        empty={t("chooseProvince")}
        onChange={(next) => {
          const id = Number(next) || null;
          setPicked(id);
          write(provinceName(id));
        }}
        className={`${className} min-h-11`}
      />
      <SearchSelect
        label={t("ward")}
        value={String(ward)}
        disabled={!wards}
        options={(wards ?? []).map(({ id, name }) => ({ value: String(id), label: name }))}
        empty={t("chooseWard")}
        onChange={(next) => write(wards?.find(({ id }) => id === Number(next))?.name, provinceName(province))}
        className={`${className} min-h-11`}
      />
    </div>
  );
}

/**
 * An address in one line. Communes and provinces are suggested while typing,
 * also by the names they had before July 2025; anything else can be kept.
 */
export default function PlaceInput({ id, label, value, onChange, className = "", placeholder, maxLength = 300 }: Props) {
  const t = useTranslations("placeInput");
  const listId = useId();
  const [found, setFound] = useState<{ keep: string; places: PlaceMatch[] } | null>(null);
  const [active, setActive] = useState(-1);
  const [lists, setLists] = useState(false);
  const pending = useRef<{ timer: number; request: AbortController } | null>(null);

  const stop = () => {
    if (!pending.current) return;
    window.clearTimeout(pending.current.timer);
    pending.current.request.abort();
    pending.current = null;
  };
  useEffect(() => stop, []);

  const close = () => {
    stop();
    setFound(null);
    setActive(-1);
  };

  const type = (text: string) => {
    onChange(text);
    stop();
    setActive(-1);
    if (text.trim().length < 2) return setFound(null);
    const request = new AbortController();
    const timer = window.setTimeout(() => {
      // Without suggestions the field still takes any text.
      load<{ keep: string; places: PlaceMatch[] }>(`/api/v1/places?q=${encodeURIComponent(text)}`, request.signal).then(
        (result) => setFound(result.places.length ? result : null),
        () => !request.signal.aborted && setFound(null),
      );
    }, 200);
    pending.current = { timer, request };
  };

  const choose = (place: PlaceMatch) => {
    onChange([found?.keep, place.label].filter(Boolean).join(", ").slice(0, maxLength));
    close();
  };

  const keys = (event: KeyboardEvent) => {
    if (!found) return;
    const count = found.places.length;
    if (event.key === "ArrowDown") setActive((active + 1) % count);
    else if (event.key === "ArrowUp") setActive(active <= 0 ? count - 1 : active - 1);
    else if (event.key === "Enter" && active >= 0) choose(found.places[active]);
    else if (event.key === "Escape") close();
    else return;
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <div
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) close();
      }}
    >
      <div className="flex items-stretch gap-2">
        <input
          id={id}
          type="text"
          role="combobox"
          aria-label={label}
          aria-autocomplete="list"
          aria-expanded={Boolean(found)}
          aria-controls={listId}
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          autoComplete="off"
          value={value}
          maxLength={maxLength}
          placeholder={placeholder ?? t("placeholder")}
          onChange={(event) => type(event.target.value)}
          onKeyDown={keys}
          className={`${className} min-w-0 flex-1`}
        />
        <button
          type="button"
          onClick={() => {
            close();
            setLists(!lists);
          }}
          aria-expanded={lists}
          aria-label={t("openLists")}
          title={t("openLists")}
          className="inline-flex min-h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-stone-300 bg-white text-teal-700 hover:bg-teal-50 dark:border-stone-600 dark:bg-stone-800 dark:text-teal-300 dark:hover:bg-stone-700"
        >
          <ListMagnifyingGlass weight="duotone" className="size-5" />
        </button>
      </div>

      <ul
        id={listId}
        role="listbox"
        aria-label={t("suggestions")}
        hidden={!found}
        className="mt-1 max-h-72 overflow-y-auto rounded-xl border border-stone-200 bg-white p-1 shadow-lg dark:border-stone-700 dark:bg-stone-900"
      >
        {found?.places.map((place, at) => (
          <li
            key={`${place.before}|${place.label}`}
            id={`${listId}-${at}`}
            role="option"
            aria-selected={at === active}
            // The input keeps the focus, so that leaving it does not close the list first.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => choose(place)}
            className={`flex min-h-11 cursor-pointer items-start gap-2 rounded-lg px-3 py-2 text-sm text-stone-900 hover:bg-teal-50 dark:text-stone-100 dark:hover:bg-stone-800 ${at === active ? "bg-teal-50 dark:bg-stone-800" : ""}`}
          >
            <MapPin weight="duotone" className="mt-0.5 size-4 shrink-0 text-teal-600 dark:text-teal-400" />
            <span>
              <span className="font-semibold">{place.label}</span>
              {place.before && (
                <span className="block text-stone-600 dark:text-stone-300">{t(place.partial ? "beforePart" : "before", { name: place.before })}</span>
              )}
            </span>
          </li>
        ))}
      </ul>

      {lists && <PlaceLists value={value} onChange={onChange} className={className} />}
    </div>
  );
}
