"use client";

import { CheckCircle, Cube } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type ReactNode, useState, useTransition } from "react";
import { setTombStyle } from "@/app/actions/graves";
import { isForTwo, TOMB_STYLES, type TombData, type TombStyle, tombStyle } from "@/lib/graves/tomb";
import TombPicture from "./TombPicture";
import TombPreview from "./TombPreview";

interface Partner {
  id: string;
  name: string;
  birthYear: number | null;
  deathYear: number | null;
  prepared: boolean;
  spouse: boolean;
}

interface TombDesignerProps {
  graveId: string;
  tomb: TombData;
  /** Somebody picked the style; otherwise it follows from the status of the grave. */
  chosen: boolean;
  status: string;
  partnerId: string | null;
  partners: Partner[];
  canEdit: boolean;
  fallback: ReactNode;
}

const GROUPS = [
  { key: "forOne", styles: TOMB_STYLES.filter((style) => !isForTwo(style)) },
  { key: "forTwo", styles: TOMB_STYLES.filter(isForTwo) },
] as const;

/** The grave in 3D, and for editors the ready-made tombs to choose from; a choice is seen before it is saved. */
export default function TombDesigner({ graveId, tomb, chosen, status, partnerId, partners, canEdit, fallback }: TombDesignerProps) {
  const t = useTranslations("tombStyles");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [style, setStyle] = useState<TombStyle | null>(null);
  const [beside, setBeside] = useState<string | null>(null);
  const [message, setMessage] = useState<"saved" | "failed" | null>(null);
  const [pending, startTransition] = useTransition();

  const shown = style ?? tomb.style;
  const besideId = beside ?? partnerId ?? partners.find(({ spouse }) => spouse)?.id ?? "";
  const other = partners.find(({ id }) => id === besideId);
  const preview: TombData =
    style === null && beside === null
      ? tomb
      : {
          ...tomb,
          style: shown,
          partner:
            isForTwo(shown) && other
              ? {
                  name: other.name,
                  prepared: other.prepared,
                  lines: ["", other.birthYear || other.deathYear ? `${other.birthYear ?? "?"} – ${other.deathYear ?? (other.prepared ? "" : "?")}` : ""],
                }
              : null,
        };

  const forget = () => {
    setStyle(null);
    setBeside(null);
  };
  const save = (next: TombStyle | null) =>
    startTransition(async () => {
      setMessage(null);
      const result = await setTombStyle(graveId, next, next && isForTwo(next) ? besideId || null : null).catch(() => ({ ok: false }) as const);
      setMessage(result.ok ? "saved" : "failed");
      if (!result.ok) return;
      setOpen(false);
      if (next === null) setStyle(tombStyle(null, status));
      router.refresh();
    });

  return (
    <div className="flex flex-col gap-3">
      {/* The picture stays in sight while the choices scroll by. */}
      <div className={open ? "sticky top-16 z-10" : ""}>
        <TombPreview className={open ? "h-64 sm:h-80" : "h-80 sm:h-96 lg:h-[28rem]"} tomb={preview} fallback={fallback} />
      </div>
      {canEdit && !open && (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setMessage(null);
              setOpen(true);
            }}
            className="btn min-h-11"
          >
            <Cube weight="duotone" className="size-5" aria-hidden="true" />
            {t("change")}
          </button>
          <span className="text-sm text-stone-600 dark:text-stone-300">{t(`style.${shown}`)}</span>
        </div>
      )}
      {open && (
        <section aria-label={t("change")} className="space-y-4 rounded-3xl border border-stone-200 bg-white p-4 dark:border-stone-700 dark:bg-stone-900">
          {GROUPS.map(({ key, styles }) => (
            <fieldset key={key}>
              <legend className="mb-2 text-sm font-semibold text-stone-700 dark:text-stone-200">{t(key)}</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {styles.map((option) => (
                  <label
                    key={option}
                    className="flex cursor-pointer flex-col items-center gap-1 rounded-2xl border border-stone-200 p-2 text-center text-sm font-medium text-stone-700 has-checked:border-teal-600 has-checked:bg-teal-50 has-checked:text-teal-900 has-focus-visible:ring-2 has-focus-visible:ring-teal-500 dark:border-stone-700 dark:text-stone-200 dark:has-checked:border-teal-500 dark:has-checked:bg-teal-900/40 dark:has-checked:text-teal-100"
                  >
                    <input type="radio" name="tomb-style" value={option} checked={shown === option} onChange={() => setStyle(option)} className="sr-only" />
                    <TombPicture style={option} className="h-16 w-full" />
                    {t(`style.${option}`)}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}

          {isForTwo(shown) && (
            <label className="block">
              <span className="mb-1 block text-sm font-semibold text-stone-700 dark:text-stone-200">{t("partner")}</span>
              <select value={besideId} onChange={(event) => setBeside(event.target.value)} className="input-base min-h-11 w-full text-base">
                <option value="">{t("nobody")}</option>
                {partners.map(({ id, name, birthYear, spouse }) => (
                  <option key={id} value={id}>
                    {[name, birthYear && `(${birthYear})`, spouse && `· ${t("spouse")}`].filter(Boolean).join(" ")}
                  </option>
                ))}
              </select>
              <span className="mt-1 block text-sm text-stone-600 dark:text-stone-300">{t("preparedHint")}</span>
            </label>
          )}

          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={pending} onClick={() => save(shown)} className="btn-primary min-h-11 disabled:opacity-60">
              {pending ? t("saving") : t("save")}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                forget();
                setOpen(false);
              }}
              className="btn min-h-11"
            >
              {t("cancel")}
            </button>
            {chosen && (
              <button type="button" disabled={pending} onClick={() => save(null)} className="btn min-h-11">
                {t("automatic")}
              </button>
            )}
          </div>
        </section>
      )}
      {message && (
        <p
          role={message === "saved" ? "status" : "alert"}
          className={`flex items-center gap-2 text-sm font-medium ${message === "saved" ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300"}`}
        >
          {message === "saved" && <CheckCircle weight="fill" className="size-5" aria-hidden="true" />}
          {t(message)}
        </p>
      )}
    </div>
  );
}
