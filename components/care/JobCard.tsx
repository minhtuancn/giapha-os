"use client";

import { Check, Copy, ShareNetwork } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState, useTransition } from "react";
import { decideCare, noteCarePaid } from "@/app/actions/care";
import { type CareJob, type FamilyStep, stepFrom, type Worker } from "@/lib/care/values";
import { formatDay } from "@/lib/graves/format";
import { Asked, Reports } from "./JobFacts";
import { money } from "@/utils/money";
import PayWorker from "./PayWorker";

const COLOURS: Record<CareJob["status"], string> = {
  offered: "bg-amber-100 text-amber-950 dark:bg-amber-950 dark:text-amber-100",
  accepted: "bg-sky-100 text-sky-950 dark:bg-sky-950 dark:text-sky-100",
  reported: "bg-violet-100 text-violet-950 dark:bg-violet-950 dark:text-violet-100",
  done: "bg-emerald-100 text-emerald-950 dark:bg-emerald-950 dark:text-emerald-100",
  declined: "bg-rose-100 text-rose-950 dark:bg-rose-950 dark:text-rose-100",
  cancelled: "bg-stone-200 text-stone-800 dark:bg-stone-700 dark:text-stone-100",
};

export default function JobCard({ job, worker, canEdit, late, onAgain }: { job: CareJob; worker?: Worker; canEdit: boolean; late: boolean; onAgain?: () => void }) {
  const t = useTranslations("care");
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [paying, setPaying] = useState(false);
  const run = (action: () => Promise<{ ok: boolean }>) => startTransition(async () => setFailed(!(await action().catch(() => ({ ok: false }))).ok));
  const share = async () => {
    const url = `${location.origin}/cham-soc-mo/${job.token}`;
    const text = t("shareText", { worker: job.workerName, grave: job.graveName });
    if (navigator.share) {
      // Closing the menu of the phone is no failure.
      await navigator.share({ text, url }).catch(() => undefined);
      return;
    }
    await navigator.clipboard.writeText(url).then(() => setCopied(true), () => prompt(t("copyByHand"), url));
  };
  const steps = (["confirm", "redo", "cancel"] as FamilyStep[]).filter((step) => stepFrom(step, job.status));
  const price = job.price ?? 0;
  const payable = canEdit && price > 0 && (job.status === "reported" || job.status === "done");
  const live = job.status === "offered" || job.status === "accepted" || job.status === "reported";

  return (
    <li id={job.id} className="card-base scroll-mt-24 space-y-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-serif text-lg font-bold break-words text-stone-900 dark:text-stone-100">
            <Link href={`/dashboard/graves/${job.graveId}`} className="hover:underline">
              {job.graveName}
            </Link>
          </h3>
          <p className="text-base text-stone-600 dark:text-stone-300">
            {t("by", { worker: job.workerName })}
            {canEdit && worker?.phone && (
              <>
                {" · "}
                <a href={`tel:${worker.phone}`} className="font-medium text-teal-800 underline dark:text-teal-300">
                  {worker.phone}
                </a>
              </>
            )}
          </p>
        </div>
        <span className="flex flex-wrap gap-2">
          {late && <span className="rounded-full bg-rose-100 px-3 py-1 text-sm font-semibold text-rose-950 dark:bg-rose-950 dark:text-rose-100">{t("late")}</span>}
          <span className={`rounded-full px-3 py-1 text-sm font-semibold ${COLOURS[job.status]}`}>{t(`status.${job.status}`)}</span>
        </span>
      </div>
      <Asked services={job.services} note={job.note} dueOn={job.dueOn} price={job.price} />
      {job.answer && <p className="border-l-4 border-stone-300 pl-3 text-base text-stone-700 dark:border-stone-600 dark:text-stone-200">{job.answer}</p>}
      {job.reports.length > 0 && <Reports reports={job.reports} />}
      {job.paidOn && <p className="text-base font-medium text-emerald-800 dark:text-emerald-300">{t("paidOn", { day: formatDay(job.paidOn), price: money(price) })}</p>}
      {canEdit && (
        <div className="flex flex-wrap gap-2">
          {live && (
            <button type="button" onClick={share} className={`${job.status === "offered" ? "btn-primary" : "btn"} min-h-11 gap-2`}>
              {copied ? <Check className="size-5" aria-hidden="true" /> : job.status === "offered" ? <ShareNetwork className="size-5" aria-hidden="true" /> : <Copy className="size-5" aria-hidden="true" />}
              {t(copied ? "copied" : "sendLink")}
            </button>
          )}
          {steps.map((step) => (
            <button
              key={step}
              type="button"
              disabled={pending}
              onClick={() => (step !== "cancel" || confirm(t("confirmCancel"))) && run(() => decideCare(job.id, step))}
              className={`${step === "confirm" && job.status === "reported" ? "btn-primary" : "btn"} min-h-11 disabled:opacity-60`}
            >
              {t(`steps.${step}`)}
            </button>
          ))}
          {payable && !job.paidOn && worker?.bankAccount && (
            <button type="button" aria-expanded={paying} onClick={() => setPaying(!paying)} className="btn min-h-11">
              {t("pay")}
            </button>
          )}
          {payable && (
            <button type="button" disabled={pending} onClick={() => run(() => noteCarePaid(job.id, !job.paidOn))} className="btn min-h-11 disabled:opacity-60">
              {t(job.paidOn ? "notPaid" : "markPaid")}
            </button>
          )}
          {!live && onAgain && (
            <button type="button" onClick={onAgain} className="btn min-h-11">
              {t("again")}
            </button>
          )}
        </div>
      )}
      {paying && payable && !job.paidOn && worker?.bankAccount && <PayWorker worker={worker} amount={price} note={t("payFor", { grave: job.graveName })} />}
      {failed && <p role="alert" className="text-base text-rose-700 dark:text-rose-300">{t("errors.failed")}</p>}
    </li>
  );
}
