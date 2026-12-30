"use client";

import { Camera, Crosshair, LinkSimple } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { type ChangeEvent, useId, useRef, useState } from "react";
import { FACTS_IN, readPhotoFacts } from "@/lib/photos/facts";
import { type Coordinates, isMapLink, linkIn, readCoordinates } from "@/lib/places/coordinates";
import { findHere, TOO_VAGUE } from "@/lib/places/here";
import { customFetch } from "@/utils/api/fetch";

type State = { is: "idle" | "asking" | "failed" | "noPhotoPlace" | "notLocated" } | { is: "locating"; accuracy: number | null } | { is: "found"; at: Coordinates; accuracy?: number };

/** A place from a link of a map app or typed coordinates, from where one stands, or from a photo taken there. */
export default function CoordinateInput({ onFound, disabled = false }: { onFound: (at: Coordinates) => void; disabled?: boolean }) {
  const t = useTranslations("coordinateInput");
  const id = useId();
  const photoRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [state, setState] = useState<State>({ is: "idle" });
  const busy = disabled || state.is === "asking" || state.is === "locating";

  const take = ({ lat, lng }: Coordinates, accuracy?: number) => {
    setState({ is: "found", at: { lat, lng }, accuracy });
    onFound({ lat, lng });
  };

  const read = async (value: string) => {
    if (!value.trim()) return;
    let at = readCoordinates(value);
    const link = linkIn(value);
    if (!at && link && isMapLink(link)) {
      setState({ is: "asking" });
      const response = await customFetch(`/api/v1/places/link?url=${encodeURIComponent(link.href)}`).catch(() => null);
      at = response?.ok ? await response.json().catch(() => null) : null;
    }
    if (at) take(at);
    else setState({ is: "failed" });
  };

  const locate = async () => {
    setState({ is: "locating", accuracy: null });
    const here = await findHere(({ accuracy }) => setState({ is: "locating", accuracy })).catch(() => null);
    if (here && here.accuracy <= TOO_VAGUE) take(here, here.accuracy);
    else setState({ is: "notLocated" });
  };

  // The photo stays on the device: only the place written in it is read.
  const readPhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const { at } = readPhotoFacts(await file.slice(0, FACTS_IN).arrayBuffer());
    if (at) take(at);
    else setState({ is: "noPhotoPlace" });
  };

  const said = () => {
    if (state.is === "locating") return state.accuracy === null ? t("locating") : t("locatingWithin", { metres: state.accuracy });
    if (state.is !== "found") return t("hint");
    const coordinates = `${state.at.lat}, ${state.at.lng}`;
    return state.accuracy ? t("foundWithin", { coordinates, metres: state.accuracy }) : t("found", { coordinates });
  };

  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold text-stone-700 dark:text-stone-200">
        {t("label")}
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          type="text"
          autoComplete="off"
          value={text}
          placeholder={t("placeholder")}
          onChange={(event) => {
            setText(event.target.value);
            if (state.is !== "locating") setState({ is: "idle" });
          }}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            // It stands inside forms that would be sent off.
            event.preventDefault();
            if (!busy) void read(text);
          }}
          className="input-base min-h-11 w-full min-w-0 text-base"
        />
        <button type="button" disabled={busy || !text.trim()} onClick={() => read(text)} className="btn min-h-11 shrink-0 gap-2 disabled:opacity-60">
          <LinkSimple weight="bold" className="size-4" aria-hidden="true" />
          {t(state.is === "asking" ? "asking" : "use")}
        </button>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={locate} className="btn min-h-11 gap-2 disabled:opacity-60">
          <Crosshair weight="duotone" className="size-5" aria-hidden="true" />
          {t("standingHere")}
        </button>
        <button type="button" disabled={busy} onClick={() => photoRef.current?.click()} className="btn min-h-11 gap-2 disabled:opacity-60">
          <Camera weight="duotone" className="size-5" aria-hidden="true" />
          {t("fromPhoto")}
        </button>
        <input ref={photoRef} type="file" accept="image/jpeg" onChange={readPhoto} className="hidden" aria-label={t("fromPhoto")} />
      </div>
      {state.is === "failed" || state.is === "noPhotoPlace" || state.is === "notLocated" ? (
        <p role="alert" className="mt-2 text-sm text-rose-700 dark:text-rose-300">{t(state.is)}</p>
      ) : (
        <p role="status" className="mt-2 text-sm text-stone-600 dark:text-stone-300">{said()}</p>
      )}
    </div>
  );
}
