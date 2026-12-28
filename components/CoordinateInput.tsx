"use client";

import { LinkSimple } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { type Coordinates, isMapLink, linkIn, readCoordinates } from "@/lib/places/coordinates";
import { customFetch } from "@/utils/api/fetch";

/** Takes a place from a link shared by a map app, or from typed coordinates. */
export default function CoordinateInput({ onFound, disabled = false }: { onFound: (at: Coordinates) => void; disabled?: boolean }) {
  const t = useTranslations("coordinateInput");
  const id = useId();
  const [text, setText] = useState("");
  const [state, setState] = useState<"idle" | "asking" | "failed" | { found: Coordinates }>("idle");

  const read = async (value: string) => {
    if (!value.trim()) return;
    let at = readCoordinates(value);
    const link = linkIn(value);
    if (!at && link && isMapLink(link)) {
      setState("asking");
      const response = await customFetch(`/api/v1/places/link?url=${encodeURIComponent(link.href)}`).catch(() => null);
      at = response?.ok ? await response.json().catch(() => null) : null;
    }
    if (!at) return setState("failed");
    setState({ found: at });
    onFound(at);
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
            setState("idle");
          }}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            // It stands inside forms that would be sent off.
            event.preventDefault();
            void read(text);
          }}
          className="input-base min-h-11 w-full min-w-0 text-base"
        />
        <button type="button" disabled={disabled || state === "asking" || !text.trim()} onClick={() => read(text)} className="btn min-h-11 shrink-0 gap-2 disabled:opacity-60">
          <LinkSimple weight="bold" className="size-4" aria-hidden="true" />
          {t(state === "asking" ? "asking" : "use")}
        </button>
      </div>
      {state === "failed" ? (
        <p role="alert" className="mt-1 text-sm text-rose-700 dark:text-rose-300">{t("failed")}</p>
      ) : (
        <p role="status" className="mt-1 text-sm text-stone-600 dark:text-stone-300">
          {typeof state === "object" ? t("found", { coordinates: `${state.found.lat}, ${state.found.lng}` }) : t("hint")}
        </p>
      )}
    </div>
  );
}
