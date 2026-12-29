"use client";

import { CheckCircle, Cube } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type ReactNode, useState, useTransition } from "react";
import { setTombDesign } from "@/app/actions/graves";
import { canRoof, type Faith, FAITHS, isForTwo, REGIONS, STRETCH, styleRegion, TOMB_LENGTH, TOMB_STYLES, type TombData, tombHeight, type TombOptions, type TombStyle, tombWidth } from "@/lib/graves/tomb";
import ColorChoice from "./ColorChoice";
import MetreInput from "./MetreInput";
import TombPicture from "./TombPicture";
import TombPreview from "./TombPreview";

interface Partner {
  id: string;
  /** As on the stone, with the name of the saint. */
  stoneName: string;
  faith: Faith | null;
  photo: string | null;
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
  /** The style without a choice. */
  automatic: TombStyle;
  /** What was chosen for this grave alone, without the colour of its area. */
  options: TombOptions;
  areaColor: string | null;
  partnerId: string | null;
  /** The religion in the profile, which the stone follows until another sign is chosen. */
  ownFaith: Faith | null;
  faithChosen: boolean;
  photo: string | null;
  portraitShown: boolean;
  partners: Partner[];
  canEdit: boolean;
  fallback: ReactNode;
}

const PLACES = ["any", ...REGIONS] as const;

/** The grave in 3D, and for editors the ready-made tombs to choose from; a choice is seen before it is saved. */
export default function TombDesigner({ graveId, tomb, chosen, automatic, options, areaColor, partnerId, ownFaith, faithChosen, photo, portraitShown, partners, canEdit, fallback }: TombDesignerProps) {
  const t = useTranslations("tombStyles");
  const tArea = useTranslations("areaDesign");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState(styleRegion(tomb.style));
  const [style, setStyle] = useState<TombStyle | null>(null);
  /** "own" follows the profile. */
  const [sign, setSign] = useState<Faith | "own" | null>(null);
  const [withPhoto, setWithPhoto] = useState<boolean | null>(null);
  const [beside, setBeside] = useState<string | null>(null);
  const [changed, setChanged] = useState<Partial<TombOptions>>({});
  const [message, setMessage] = useState<"saved" | "failed" | null>(null);
  const [pending, startTransition] = useTransition();

  const shown = style ?? tomb.style;
  // An empty place that was saved stays empty; a tomb for two picked just now offers the spouse.
  const leftEmpty = chosen && isForTwo(tomb.style) && !partnerId;
  const besideId = beside ?? partnerId ?? (leftEmpty ? "" : null) ?? partners.find(({ spouse }) => spouse)?.id ?? "";
  const other = partners.find(({ id }) => id === besideId);
  const shownSign = sign ?? (faithChosen ? (tomb.faith ?? "own") : "own");
  const faith = shownSign === "own" ? ownFaith : shownSign;
  const photos = withPhoto ?? portraitShown;
  const portrait = (address: string | null, belief: Faith | null) => (photos && belief !== "islam" ? address : null);
  const untouched = style === null && beside === null && sign === null && withPhoto === null && !Object.keys(changed).length;
  const wanted = { ...options, ...changed };
  const change = (values: Partial<TombOptions>) => setChanged((before) => ({ ...before, ...values }));
  const measure = (key: "width" | "length" | "height", usual: number) => (
    <MetreInput key={`${key}${usual}`} label={tArea(key)} value={wanted[key]} usual={usual} min={usual * STRETCH[0]} max={usual * STRETCH[1]} onChange={(value) => change({ [key]: value })} />
  );
  const preview: TombData = untouched
      ? tomb
      : {
          ...tomb,
          style: shown,
          options: { ...wanted, color: wanted.color ?? areaColor },
          faith,
          portrait: portrait(photo, faith),
          partner:
            isForTwo(shown) && other
              ? {
                  name: other.stoneName,
                  faith: other.faith,
                  portrait: portrait(other.photo, other.faith),
                  prepared: other.prepared,
                  lines: ["", other.birthYear || other.deathYear ? `${other.birthYear ?? "?"} – ${other.deathYear ?? (other.prepared ? "" : "?")}` : ""],
                }
              : null,
        };

  const forget = () => {
    setStyle(null);
    setBeside(null);
    setSign(null);
    setWithPhoto(null);
    setChanged({});
    setPlace(styleRegion(tomb.style));
  };
  const save = (next: TombStyle | null) =>
    startTransition(async () => {
      setMessage(null);
      const result = await setTombDesign(graveId, {
        style: next,
        partnerId: next && isForTwo(next) ? besideId || null : null,
        faith: shownSign === "own" ? null : shownSign,
        portrait: photos,
        options: wanted,
      }).catch(() => ({ ok: false }) as const);
      setMessage(result.ok ? "saved" : "failed");
      if (!result.ok) return;
      setOpen(false);
      if (next === null) setStyle(automatic);
      else setStyle(next);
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
          <div role="group" aria-label={t("region")} className="flex flex-wrap gap-2">
            {PLACES.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={place === option}
                onClick={() => setPlace(option)}
                className="min-h-11 rounded-full border border-stone-200 px-4 text-sm font-semibold text-stone-700 aria-pressed:border-teal-700 aria-pressed:bg-teal-700 aria-pressed:text-white dark:border-stone-700 dark:text-stone-200"
              >
                {t(`regions.${option}`)}
              </button>
            ))}
          </div>
          {place !== "any" && <p className="text-sm text-stone-600 dark:text-stone-300">{t(`regionNotes.${place}`)}</p>}
          <fieldset>
            <legend className="sr-only">{t("change")}</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {TOMB_STYLES.filter((option) => styleRegion(option) === place).map((option) => (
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

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-sm font-semibold text-stone-700 dark:text-stone-200">{t("faith")}</span>
              <select value={shownSign} onChange={(event) => setSign(event.target.value as Faith | "own")} className="input-base min-h-11 w-full text-base">
                <option value="own">{t("faithOwn", { faith: t(`faiths.${ownFaith ?? "unknown"}`) })}</option>
                {FAITHS.map((option) => (
                  <option key={option} value={option}>
                    {t(`faiths.${option}`)}
                  </option>
                ))}
              </select>
            </label>
            <div className="self-end">
              {photo || other?.photo ? (
                <label className="flex min-h-11 cursor-pointer items-center gap-3 text-base text-stone-700 dark:text-stone-200">
                  <input type="checkbox" checked={photos && faith !== "islam"} disabled={faith === "islam"} onChange={(event) => setWithPhoto(event.target.checked)} className="size-5 accent-teal-700" />
                  {t("portrait")}
                </label>
              ) : (
                <p className="text-sm text-stone-600 dark:text-stone-300">{t("noPhoto")}</p>
              )}
            </div>
          </div>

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

          {shown !== "martyr" && (
            <fieldset className="space-y-4">
              <legend className="mb-2 text-base font-bold text-stone-900 dark:text-stone-100">{t("ownSize")}</legend>
              <div className="grid grid-cols-3 gap-3">
                {measure("width", tombWidth(shown))}
                {measure("length", TOMB_LENGTH)}
                {measure("height", tombHeight(shown))}
              </div>
              <ColorChoice label={tArea("stoneColor")} value={wanted.color} onChange={(color) => change({ color })} />
              <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
                <label className="flex min-h-11 cursor-pointer items-center gap-3 text-base text-stone-700 dark:text-stone-200">
                  <input type="checkbox" checked={wanted.bench} onChange={(event) => change({ bench: event.target.checked })} className="size-5 accent-teal-700" />
                  {t("bench")}
                </label>
                {canRoof(shown) && (
                  <label className="block">
                    <span className="mb-1 block text-sm font-semibold text-stone-700 dark:text-stone-200">{t("roof")}</span>
                    <select value={String(wanted.roof)} onChange={(event) => change({ roof: event.target.value === "null" ? null : event.target.value === "true" })} className="input-base min-h-11 text-base">
                      <option value="null">{t("roofUsual")}</option>
                      <option value="true">{t("roofYes")}</option>
                      <option value="false">{t("roofNo")}</option>
                    </select>
                  </label>
                )}
              </div>
            </fieldset>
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
