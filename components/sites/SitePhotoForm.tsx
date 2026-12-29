"use client";

import { MagnifyingGlass } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type FormEvent, useEffect, useMemo, useState } from "react";
import { proposeGrave } from "@/app/actions/sites";
import SearchSelect from "@/components/SearchSelect";
import { BOXES } from "@/lib/graves/drawing";
import { formatDay } from "@/lib/graves/format";
import type { Corner } from "@/lib/graves/plan";
import type { StoneReading } from "@/lib/ocr/readStone";
import { FACTS_IN, isWholeView, type PhotoFacts, readPhotoFacts } from "@/lib/photos/facts";
import { shrinkPhoto } from "@/lib/photos/shrink";
import { gravesNamed, yearOf } from "@/lib/sites/match";
import type { PublicGrave, Site } from "@/lib/sites/values";
import { customFetch } from "@/utils/api/fetch";
import { Field, Spot, style } from "./SiteForm";

/** Named one by one, so that an iPhone hands over a JPEG with its place in it. */
const PICTURES = "image/jpeg,image/png,image/webp";
const MOST_BYTES = 20 * 1024 * 1024;
const MESSAGES = ["forbidden", "gone", "tooMany", "noPicture", "tooLarge", "notWhole"] as const;
type Problem = (typeof MESSAGES)[number] | "failed" | "badGrave";

interface Chosen {
  file: File;
  preview: string;
  facts: PhotoFacts;
}
interface Stone {
  name: string;
  birthYear: string;
  deathYear: string;
}
const years = (stone: Stone) => ({ name: stone.name, birthYear: Number(stone.birthYear) || null, deathYear: Number(stone.deathYear) || null });

/** A photo of the place or of a tomb: where it was taken and what stands on the stone are read from it, and put right by hand. */
export default function SitePhotoForm({ site, graves, onClose }: { site: Site; graves: PublicGrave[]; onClose: () => void }) {
  const t = useTranslations("sitePhotos");
  const tSites = useTranslations("sites");
  const router = useRouter();
  const [chosen, setChosen] = useState<Chosen | null>(null);
  const [at, setAt] = useState<Corner | null>(null);
  const [panorama, setPanorama] = useState(false);
  const [caption, setCaption] = useState("");
  const [graveId, setGraveId] = useState("");
  const [reading, setReading] = useState<"no" | "yes" | "nothing" | "busy" | "unavailable">("no");
  const [stone, setStone] = useState<Stone | null>(null);
  const [addGrave, setAddGrave] = useState(false);
  const [state, setState] = useState<"open" | "sending" | "saved" | "sent" | { problem: Problem }>("open");

  const preview = chosen?.preview;
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  const named = useMemo(() => graves.filter((grave) => grave.name !== null), [graves]);
  const choices = useMemo(() => named.map((grave) => ({ value: grave.id, label: [grave.name, (grave.birthYear || grave.deathYear) && `(${grave.birthYear ?? "?"} – ${grave.deathYear ?? "?"})`].filter(Boolean).join(" "), hint: grave.family?.name })), [named]);
  const likely = stone ? gravesNamed(graves, years(stone)) : [];

  const choose = async (file: File | undefined) => {
    if (!file) return;
    const facts = readPhotoFacts(await file.slice(0, FACTS_IN).arrayBuffer());
    const url = URL.createObjectURL(file);
    const size = await new Promise<{ width: number; height: number } | null>((resolve) => {
      const picture = new Image();
      picture.onload = () => resolve({ width: picture.naturalWidth, height: picture.naturalHeight });
      picture.onerror = () => resolve(null);
      picture.src = url;
    });
    setChosen({ file, preview: url, facts });
    setAt(facts.at ? [facts.at.lat, facts.at.lng] : null);
    setPanorama(Boolean(facts.panorama) || (size !== null && isWholeView(size.width, size.height)));
    setStone(null);
    setAddGrave(false);
    setGraveId("");
    setReading("no");
    setState("open");
  };

  const read = async () => {
    if (!chosen) return;
    setReading("yes");
    const body = new FormData();
    body.append("file", await shrinkPhoto(chosen.file, 2000), "stone.jpg");
    const response = await customFetch("/api/v1/sites/stone", { method: "POST", body }).catch(() => null);
    if (!response?.ok) return setReading(response?.status === 429 ? "busy" : "unavailable");
    const { suggested } = (await response.json()) as StoneReading;
    if (!suggested.fullName && !suggested.birthDate && !suggested.deathDate) return setReading("nothing");
    const found: Stone = { name: suggested.fullName ?? "", birthYear: String(yearOf(suggested.birthDate) ?? ""), deathYear: String(yearOf(suggested.deathDate) ?? "") };
    setReading("no");
    setStone(found);
    const match = gravesNamed(graves, years(found));
    setGraveId(match[0]?.id ?? "");
    setAddGrave(match.length === 0);
  };

  const send = async (): Promise<"saved" | "sent" | { problem: Problem }> => {
    const failed = { problem: "failed" } as const;
    if (!chosen) return { problem: "noPicture" };
    const file = panorama ? chosen.file : await shrinkPhoto(chosen.file, 2400);
    if (file.size > MOST_BYTES) return { problem: "tooLarge" };
    let shows = graveId;
    if (stone && addGrave && !graveId) {
      const { single } = BOXES;
      const grave = await proposeGrave(site.id, { ...years(stone), lat: at?.[0] ?? null, lng: at?.[1] ?? null, note: "", tomb: { double: false, width: single.width[2], length: single.length[2], facing: null } });
      if (!grave.ok) return { problem: grave.error === "name" ? "badGrave" : grave.error === "tooMany" ? "tooMany" : "failed" };
      shows = grave.id;
      // Sent again after a failure, it must not come twice.
      setGraveId(shows);
      setAddGrave(false);
    }
    const body = new FormData();
    body.append("file", file, "photo.jpg");
    body.append("panorama", String(panorama));
    body.append("caption", caption);
    if (at) {
      body.append("lat", String(at[0]));
      body.append("lng", String(at[1]));
    }
    if (chosen.facts.takenOn) body.append("takenOn", chosen.facts.takenOn);
    if (shows) body.append("graveId", shows);
    const response = await customFetch(`/api/v1/sites/${site.id}/photos`, { method: "POST", body });
    const result = (await response.json().catch(() => null)) as { ok: true; applied: boolean } | { ok: false; error: string } | null;
    if (!result) return failed;
    if (result.ok) return result.applied ? "saved" : "sent";
    return { problem: MESSAGES.find((known) => known === result.error) ?? "failed" };
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setState("sending");
    const result = await send().catch(() => ({ problem: "failed" }) as const);
    setState(result);
    if (typeof result === "string") router.refresh();
  };

  const done = state === "saved" || state === "sent";
  const problem = typeof state === "object" ? state.problem : null;
  return (
    <form onSubmit={submit} aria-label={t("add")} className="grid gap-4 rounded-3xl border border-stone-200 bg-white p-5 sm:grid-cols-2 sm:p-6 dark:border-stone-700 dark:bg-stone-900">
      <h3 className="text-lg font-bold text-stone-900 sm:col-span-2 dark:text-stone-100">{t("add")}</h3>
      {!done && (
        <>
          <p className="text-base text-stone-600 sm:col-span-2 dark:text-stone-300">{t("hint")}</p>
          <Field label={t("file")} wide>
            {(id) => <input id={id} type="file" accept={PICTURES} onChange={(event) => choose(event.target.files?.[0])} className="block min-h-11 w-full text-base text-stone-700 file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-xl file:border-0 file:bg-teal-700 file:px-4 file:text-base file:font-semibold file:text-white dark:text-stone-200" />}
          </Field>
          {chosen && (
            <>
              <div className="space-y-3">
                {/* eslint-disable-next-line @next/next/no-img-element -- a file that is not uploaded yet */}
                <img src={chosen.preview} alt={t("preview")} className="max-h-80 w-full rounded-2xl bg-stone-100 object-contain dark:bg-stone-800" />
                {chosen.facts.takenOn && <p className="text-base text-stone-700 dark:text-stone-200">{t("takenOn", { day: formatDay(chosen.facts.takenOn) })}</p>}
              </div>
              <div className="space-y-4">
                <label className="flex min-h-11 cursor-pointer items-start gap-3 text-base text-stone-800 dark:text-stone-100">
                  <input type="checkbox" checked={panorama} onChange={(event) => setPanorama(event.target.checked)} className="mt-0.5 size-6 shrink-0 accent-teal-700" />
                  <span>
                    {t("isPanorama")}
                    <span className="block text-sm text-stone-600 dark:text-stone-300">{t("panoramaHint")}</span>
                  </span>
                </label>
                {!panorama && (
                  <div>
                    <button type="button" disabled={reading === "yes"} onClick={read} className="btn min-h-11 gap-2 disabled:opacity-60">
                      <MagnifyingGlass weight="bold" className="size-4" aria-hidden="true" />
                      {t(reading === "yes" ? "reading" : "readStone")}
                    </button>
                    <p role="status" className="mt-1 text-sm text-stone-600 dark:text-stone-300">
                      {reading === "no" || reading === "yes" ? t("readHint") : t(`readFailed.${reading}`)}
                    </p>
                  </div>
                )}
              </div>
              {stone && !panorama && (
                <fieldset className="grid gap-4 rounded-2xl border border-teal-200 bg-teal-50 p-4 sm:col-span-2 sm:grid-cols-2 dark:border-teal-800 dark:bg-teal-950/40">
                  <legend className="px-1 text-base font-bold text-stone-900 dark:text-stone-100">{t("onStone")}</legend>
                  <p className="text-sm text-stone-700 sm:col-span-2 dark:text-stone-200">{t("checkStone")}</p>
                  <Field label={tSites("personName")} wide>
                    {(id) => <input id={id} maxLength={200} value={stone.name} onChange={(event) => setStone({ ...stone, name: event.target.value })} className={style} />}
                  </Field>
                  {(["birthYear", "deathYear"] as const).map((key) => (
                    <Field key={key} label={tSites(key)}>
                      {(id) => <input id={id} type="number" inputMode="numeric" min={1} max={new Date().getFullYear()} value={stone[key]} onChange={(event) => setStone({ ...stone, [key]: event.target.value })} className={style} />}
                    </Field>
                  ))}
                  {likely.length > 0 && (
                    <div className="space-y-2 sm:col-span-2">
                      <p className="text-base text-stone-800 dark:text-stone-100">{t("likely")}</p>
                      {likely.map((grave) => (
                        <button key={grave.id} type="button" aria-pressed={graveId === grave.id} onClick={() => setGraveId(graveId === grave.id ? "" : grave.id)} className={`btn min-h-11 w-full justify-start text-left ${graveId === grave.id ? "border-teal-700 ring-2 ring-teal-700" : ""}`}>
                          {[grave.name, `${grave.birthYear ?? "?"} – ${grave.deathYear ?? "?"}`, grave.family?.name].filter(Boolean).join(" · ")}
                        </button>
                      ))}
                    </div>
                  )}
                  {!graveId && (
                    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-base text-stone-800 sm:col-span-2 dark:text-stone-100">
                      <input type="checkbox" checked={addGrave} onChange={(event) => setAddGrave(event.target.checked)} className="size-6 shrink-0 accent-teal-700" />
                      {t("addThisGrave")}
                    </label>
                  )}
                </fieldset>
              )}
              {choices.length > 0 && (
                <Field label={t("whose")} wide>
                  {(id) => <SearchSelect id={id} value={graveId} onChange={setGraveId} options={choices} empty={t("nobodys")} className={style} />}
                </Field>
              )}
              <Field label={t("caption")} wide>
                {(id) => <input id={id} maxLength={300} value={caption} onChange={(event) => setCaption(event.target.value)} className={style} />}
              </Field>
              <p role="status" className={`text-base sm:col-span-2 ${chosen.facts.at ? "text-teal-800 dark:text-teal-300" : "text-stone-700 dark:text-stone-200"}`}>
                {t(chosen.facts.at ? "placeRead" : "noPlace")}
              </p>
              <Spot at={at} near={site} onChange={setAt} />
            </>
          )}
        </>
      )}
      {done && (
        <p role="status" className="text-base text-teal-800 sm:col-span-2 dark:text-teal-300">
          {tSites(state)}
        </p>
      )}
      {problem && (
        <p role="alert" className="text-base text-rose-700 sm:col-span-2 dark:text-rose-300">
          {t(`problems.${problem}`)}
        </p>
      )}
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        {!done && (
          <button type="submit" disabled={!chosen || state === "sending"} className="btn-primary min-h-11 disabled:opacity-60">
            {tSites(state === "sending" ? "sending" : "send")}
          </button>
        )}
        <button type="button" onClick={onClose} className="btn min-h-11">
          {tSites("close")}
        </button>
      </div>
    </form>
  );
}
