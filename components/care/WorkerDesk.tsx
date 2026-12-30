"use client";

import { Camera, MapPin, NavigationArrow, X } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import type { WorkerView } from "@/lib/care/server";
import { MOST_PHOTOS, stepFrom, type WorkerStep } from "@/lib/care/values";
import { directionsUrl, formatDay } from "@/lib/graves/format";
import { shrinkPhoto } from "@/lib/photos/shrink";
import { Asked, Reports } from "./JobFacts";
import { money } from "@/utils/money";

const LONGEST = 2000;
const PROBLEMS = ["gone", "noPicture", "tooLarge", "tooMany"] as const;

/** The page behind the link of a worker: where the grave is, what to do, yes or no, and photos when it is done. */
export default function WorkerDesk({ token, job }: { token: string; job: WorkerView }) {
  const t = useTranslations("care");
  const router = useRouter();
  const [note, setNote] = useState("");
  const [photos, setPhotos] = useState<Array<{ file: File; url: string }>>([]);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<{ ok: boolean; text: string } | null>(null);
  const may = (step: WorkerStep) => stepFrom(step, job.status) !== null;
  const { grave } = job;
  useEffect(() => () => photos.forEach(({ url }) => URL.revokeObjectURL(url)), [photos]);

  const send = async (step: WorkerStep) => {
    setBusy(true);
    setSaid(null);
    const form = new FormData();
    form.set("step", step);
    form.set("note", note);
    // One after another: pictures of a phone fill its memory.
    if (step === "report") for (const { file } of photos) form.append("photo", await shrinkPhoto(file, LONGEST), "photo.jpg");
    const response = await fetch(`/api/v1/care/${token}`, { method: "POST", body: form }).catch(() => null);
    const answer = (await response?.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    setBusy(false);
    if (answer?.ok) {
      setNote("");
      setPhotos([]);
      setSaid({ ok: true, text: t(`sent.${step}`) });
      router.refresh();
    } else setSaid({ ok: false, text: t(`errors.${PROBLEMS.find((one) => one === answer?.error) ?? "failed"}`) });
  };
  const place = [grave.cemetery, grave.address].filter(Boolean).join(", ");
  const spot = [grave.row !== null && t("row", { number: grave.row }), grave.column !== null && t("column", { number: grave.column })].filter(Boolean).join(", ");

  return (
    <div className="space-y-6">
      <header>
        <p className="text-base text-stone-600 dark:text-stone-300">{t("from", { family: job.family, worker: job.worker })}</p>
        <h1 className="title break-words">{t("deskFor", { grave: grave.name })}</h1>
        {grave.years && <p className="text-base text-stone-600 dark:text-stone-300">{grave.years}</p>}
        <p className="mt-2 text-base font-semibold text-teal-900 dark:text-teal-200">{t(`deskStatus.${job.status}`)}</p>
      </header>
      <section className="card-base space-y-4 p-4 sm:p-6">
        <h2 className="font-serif text-lg font-bold text-stone-900 dark:text-stone-100">{t("whatToDo")}</h2>
        <Asked services={job.services} note={job.note} dueOn={job.dueOn} price={job.price} />
        {job.price > 0 && <p className="text-base text-stone-600 dark:text-stone-300">{job.paidOn ? t("paidOn", { day: formatDay(job.paidOn), price: money(job.price) }) : t("paidDirectly")}</p>}
        {(place || spot) && (
          <p className="flex gap-2 text-base text-stone-800 dark:text-stone-100">
            <MapPin className="mt-0.5 size-5 shrink-0 text-teal-700 dark:text-teal-300" aria-hidden="true" />
            {[place, spot].filter(Boolean).join(" · ")}
          </p>
        )}
        {grave.lat !== null && grave.lng !== null && (
          <a href={directionsUrl(grave.lat, grave.lng)} target="_blank" rel="noopener noreferrer" className="btn min-h-11 gap-2">
            <NavigationArrow className="size-5" aria-hidden="true" />
            {t("directions")}
          </a>
        )}
      </section>
      {(may("accept") || may("report")) && (
        <form
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            void send(may("accept") ? "accept" : "report");
          }}
          className="card-base space-y-4 p-4 sm:p-6"
        >
          <h2 className="font-serif text-lg font-bold text-stone-900 dark:text-stone-100">{t(may("accept") ? "yourAnswer" : "yourReport")}</h2>
          {!may("accept") && (
            <div>
              <label className="btn min-h-11 w-full cursor-pointer gap-2 sm:w-auto">
                <Camera className="size-5" aria-hidden="true" />
                {t("addPhotos", { most: MOST_PHOTOS })}
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="sr-only"
                  onChange={(event) => {
                    const files = [...(event.target.files ?? [])].slice(0, MOST_PHOTOS - photos.length);
                    event.target.value = "";
                    setPhotos([...photos.map(({ file }) => file), ...files].map((file) => ({ file, url: URL.createObjectURL(file) })));
                  }}
                />
              </label>
              {photos.length > 0 && (
                <ul className="mt-3 grid grid-cols-3 gap-2">
                  {photos.map(({ url }, index) => (
                    <li key={url} className="relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={url} alt={t("photo", { number: index + 1 })} className="aspect-square w-full rounded-xl object-cover" />
                      <button type="button" aria-label={t("dropPhoto", { number: index + 1 })} onClick={() => setPhotos(photos.filter((_, other) => other !== index).map(({ file }) => ({ file, url: URL.createObjectURL(file) })))} className="absolute top-1 right-1 flex size-11 items-center justify-center rounded-full bg-stone-950/70 text-white">
                        <X className="size-5" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          <label className="block">
            <span className="mb-1 block text-base font-semibold text-stone-800 dark:text-stone-100">{t("words")}</span>
            <textarea rows={3} maxLength={1000} value={note} onChange={(event) => setNote(event.target.value)} className="input-base w-full text-base" />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={busy || (!may("accept") && !photos.length)} className="btn-primary min-h-12 text-base disabled:opacity-60">
              {t(busy ? "sending" : may("accept") ? "accept" : "sendReport")}
            </button>
            {may("decline") && (
              <button type="button" disabled={busy} onClick={() => confirm(t("confirmDecline")) && void send("decline")} className="btn min-h-12 text-base disabled:opacity-60">
                {t("decline")}
              </button>
            )}
          </div>
        </form>
      )}
      <p role="status" className={`text-base ${said?.ok === false ? "text-rose-700 dark:text-rose-300" : "text-teal-800 dark:text-teal-300"}`}>
        {said?.text}
      </p>
      {job.reports.length > 0 && (
        <section className="card-base p-4 sm:p-6">
          <h2 className="mb-3 font-serif text-lg font-bold text-stone-900 dark:text-stone-100">{t("sentReports")}</h2>
          <Reports reports={job.reports} />
        </section>
      )}
    </div>
  );
}
