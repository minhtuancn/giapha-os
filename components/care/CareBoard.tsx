"use client";

import { Plus } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useRef, useState, useTransition } from "react";
import { dropWorker } from "@/app/actions/care";
import { PageSection } from "@/components/PageFrame";
import type { Choice } from "@/components/SearchSelect";
import { type CareJob, type NewJob, STILL_OPEN, type Worker } from "@/lib/care/values";
import { bankName } from "@/lib/pay/vietqr";
import JobCard from "./JobCard";
import JobForm from "./JobForm";
import WorkerForm from "./WorkerForm";

/** Who looks after the graves of the family, what they were asked to do, and what they sent back. */
export default function CareBoard({ jobs, workers: known, graves, canEdit, today, graveId }: { jobs: CareJob[]; workers: Worker[]; graves: Choice[]; canEdit: boolean; today: string; graveId: string | null }) {
  const t = useTranslations("care");
  const workers = known.filter(({ retired }) => !retired);
  const topRef = useRef<HTMLDivElement>(null);
  const [asking, setAsking] = useState<Partial<NewJob> | null>(graveId && canEdit && workers.length ? { graveId } : null);
  const [editing, setEditing] = useState<string | null>(null);
  const [made, setMade] = useState(false);
  const [pending, startTransition] = useTransition();
  const byId = new Map(known.map((worker) => [worker.id, worker]));
  const open = jobs.filter(({ status }) => STILL_OPEN.includes(status));
  const over = jobs.filter(({ status }) => !STILL_OPEN.includes(status));
  const card = (job: CareJob) => (
    <JobCard
      key={job.id}
      job={job}
      worker={byId.get(job.workerId)}
      canEdit={canEdit}
      late={(job.status === "offered" || job.status === "accepted") && job.dueOn !== null && job.dueOn < today}
      onAgain={
        canEdit && workers.length
          ? () => {
              const { graveId: grave, services, note, price = 0 } = job;
              setMade(false);
              setAsking({ graveId: grave, ...(!byId.get(job.workerId)?.retired && { workerId: job.workerId }), services, note, price });
              topRef.current?.scrollIntoView({ block: "start" });
            }
          : undefined
      }
    />
  );

  return (
    <>
      {canEdit && (
        <div ref={topRef} className="scroll-mt-24">
          <PageSection title={t("giveTitle")} description={workers.length ? t("giveHint") : t("workerFirst")}>
            {asking ? (
              <JobForm
                key={JSON.stringify(asking)}
                start={asking}
                graves={graves}
                workers={workers}
                today={today}
                onDone={(done) => {
                  setAsking(null);
                  setMade(done);
                }}
              />
            ) : (
              workers.length > 0 && (
                <button type="button" onClick={() => (setMade(false), setAsking({}))} className="btn-primary min-h-11 gap-2">
                  <Plus className="size-5" aria-hidden="true" />
                  {t("newJob")}
                </button>
              )
            )}
            <p role="status" className="mt-2 text-base text-teal-800 dark:text-teal-300">
              {made && t("given")}
            </p>
          </PageSection>
        </div>
      )}
      <section aria-label={t("openJobs")} className="space-y-3">
        <h2 className="font-serif text-lg font-bold text-stone-900 dark:text-stone-100">{t("openJobs")}</h2>
        {open.length ? <ul className="space-y-4">{open.map(card)}</ul> : <p className="text-base text-stone-600 dark:text-stone-300">{t("noOpenJobs")}</p>}
      </section>
      {over.length > 0 && (
        <section aria-label={t("pastJobs")} className="space-y-3">
          <h2 className="font-serif text-lg font-bold text-stone-900 dark:text-stone-100">{t("pastJobs")}</h2>
          <ul className="space-y-4">{over.map(card)}</ul>
        </section>
      )}
      {canEdit && (
        <PageSection title={t("workers")} description={t("workersHint")}>
          <ul className="space-y-3">
            {workers.map((worker) =>
              editing === worker.id ? (
                <li key={worker.id}>
                  <WorkerForm worker={worker} onDone={() => setEditing(null)} />
                </li>
              ) : (
                <li key={worker.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3 last:border-0 dark:border-stone-700">
                  <div className="min-w-0 text-base">
                    <p className="font-semibold text-stone-900 dark:text-stone-100">{worker.name}</p>
                    <p className="break-words text-stone-600 dark:text-stone-300">{[worker.phone, worker.bankBin && `${bankName(worker.bankBin)} ${worker.bankAccount}`, worker.note].filter(Boolean).join(" · ")}</p>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setEditing(worker.id)} aria-label={t("editWorker", { name: worker.name })} className="btn min-h-11">
                      {t("edit")}
                    </button>
                    <button type="button" disabled={pending} aria-label={t("removeWorker", { name: worker.name })} onClick={() => confirm(t("confirmRemove", { name: worker.name })) && startTransition(async () => void (await dropWorker(worker.id).catch(() => null)))} className="btn min-h-11 disabled:opacity-60">
                      {t("remove")}
                    </button>
                  </div>
                </li>
              ),
            )}
          </ul>
          <div className="mt-4">
            {editing === "new" ? (
              <WorkerForm onDone={() => setEditing(null)} />
            ) : (
              <button type="button" onClick={() => setEditing("new")} className="btn min-h-11 gap-2">
                <Plus className="size-5" aria-hidden="true" />
                {t("addWorker")}
              </button>
            )}
          </div>
        </PageSection>
      )}
    </>
  );
}
