"use client";

import { useTranslations } from "next-intl";
import { type FormEvent, useState } from "react";
import { askForCare } from "@/app/actions/care";
import SearchSelect, { type Choice } from "@/components/SearchSelect";
import { MOST_PRICE, type NewJob, type Service, SERVICES, type Worker } from "@/lib/care/values";
import { money } from "@/utils/money";

const labelStyle = "mb-1 block text-base font-semibold text-stone-800 dark:text-stone-100";

export default function JobForm({ start, graves, workers, today, onDone }: { start: Partial<NewJob>; graves: Choice[]; workers: Worker[]; today: string; onDone: (made: boolean) => void }) {
  const t = useTranslations("care");
  const [job, setJob] = useState<NewJob>({ graveId: "", services: ["clean", "photos"], note: "", dueOn: null, price: 0, ...start, workerId: workers.some(({ id }) => id === start.workerId) ? start.workerId! : (workers[0]?.id ?? "") });
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const toggle = (service: Service) => setJob({ ...job, services: job.services.includes(service) ? job.services.filter((one) => one !== service) : [...job.services, service] });
  const send = async (event: FormEvent) => {
    event.preventDefault();
    if (!job.graveId) return setProblem(t("errors.noGrave"));
    setBusy(true);
    const result = await askForCare({ ...job }).catch(() => ({ ok: false, error: "failed" }) as const);
    setBusy(false);
    if (result.ok) onDone(true);
    else setProblem(t(`errors.${result.error}`));
  };
  return (
    <form onSubmit={send} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <span className={labelStyle}>{t("grave")}</span>
          <SearchSelect label={t("grave")} value={job.graveId} options={graves} placeholder={t("chooseGrave")} onChange={(graveId) => setJob({ ...job, graveId })} />
        </div>
        <div>
          <span className={labelStyle}>{t("worker")}</span>
          <SearchSelect label={t("worker")} value={job.workerId} options={workers.map(({ id, name, phone }) => ({ value: id, label: name, hint: phone }))} onChange={(workerId) => setJob({ ...job, workerId })} />
        </div>
      </div>
      <fieldset>
        <legend className={labelStyle}>{t("whatToDo")}</legend>
        <div className="flex flex-wrap gap-2">
          {SERVICES.map((service) => (
            <label key={service} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-3 text-base ${job.services.includes(service) ? "border-teal-700 bg-teal-50 text-teal-950 dark:bg-teal-950 dark:text-teal-50" : "border-stone-300 text-stone-800 dark:border-stone-600 dark:text-stone-100"}`}>
              <input type="checkbox" checked={job.services.includes(service)} onChange={() => toggle(service)} className="size-5 accent-teal-700" />
              {t(`services.${service}`)}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block">
        <span className={labelStyle}>{t("note")}</span>
        <textarea rows={3} maxLength={1000} value={job.note} onChange={(event) => setJob({ ...job, note: event.target.value })} placeholder={t("noteHint")} className="input-base w-full text-base" />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className={labelStyle}>{t("due")}</span>
          <input type="date" min={today} value={job.dueOn ?? ""} onChange={(event) => setJob({ ...job, dueOn: event.target.value || null })} className="input-base min-h-11 w-full text-base" />
        </label>
        <label className="block">
          <span className={labelStyle}>{t("price")}</span>
          <input type="number" inputMode="numeric" min={0} max={MOST_PRICE} step={1000} value={job.price || ""} onChange={(event) => setJob({ ...job, price: Number(event.target.value) || 0 })} className="input-base min-h-11 w-full text-base" />
          <span className="mt-1 block text-sm text-stone-600 dark:text-stone-300">{job.price > 0 ? money(job.price) : t("priceHint")}</span>
        </label>
      </div>
      {problem && <p role="alert" className="text-base text-rose-700 dark:text-rose-300">{problem}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy} className="btn-primary min-h-11 disabled:opacity-60">
          {t("give")}
        </button>
        <button type="button" onClick={() => onDone(false)} className="btn min-h-11">
          {t("close")}
        </button>
      </div>
    </form>
  );
}
