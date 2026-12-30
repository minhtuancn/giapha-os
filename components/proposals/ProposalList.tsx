"use client";

import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useState, useTransition } from "react";
import { answerProposal, takeBackProposal } from "@/app/actions/proposals";
import type { Answer, Proposal } from "@/lib/proposals/server";

/** Values that are codes are read out; the rest is shown as written. */
function useValue() {
  const t = useTranslations("history");
  const tHours = useTranslations("proposals");
  return (field: string, value: string | null) => {
    if (value === null) return "—";
    if (field === "gender") return t.has(`gender.${value}`) ? t(`gender.${value}`) : value;
    if (value === "true") return t("yes");
    return field === "birth_hour" ? tHours("hour", { hour: value }) : value;
  };
}

function Entry({ proposal, children }: { proposal: Proposal; children?: ReactNode }) {
  const t = useTranslations("proposals");
  const tField = useTranslations("history.fields");
  const format = useFormatter();
  const shown = useValue();
  const { person, lines, note, reason } = proposal;
  return (
    <li className="card-base p-4 sm:p-5">
      <p className="text-base font-bold text-stone-900 dark:text-stone-100">
        {t.rich(`about.${proposal.kind}`, {
          by: proposal.by ?? t("someone"),
          name: person.birthYear ? `${person.name} (${person.birthYear})` : person.name,
          person: (chunks) => (
            <Link href={`/dashboard/members/${person.id}`} className="text-teal-800 underline dark:text-teal-300">
              {chunks}
            </Link>
          ),
        })}
      </p>
      <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">{[format.dateTime(new Date(proposal.at), { dateStyle: "medium", timeStyle: "short" }), t(`status.${proposal.status}`)].join(" · ")}</p>
      {lines.length > 0 && (
        <dl className="mt-3 grid gap-3 sm:grid-cols-2">
          {lines.map(({ field, before, after }) => (
            <div key={field} className="min-w-0">
              <dt className="text-sm text-stone-600 dark:text-stone-300">{tField(field)}</dt>
              {before !== null && <dd className="text-base break-words text-stone-600 line-through dark:text-stone-300">{shown(field, before)}</dd>}
              <dd className="text-base font-semibold break-words whitespace-pre-line text-stone-900 dark:text-stone-100">{shown(field, after)}</dd>
            </div>
          ))}
        </dl>
      )}
      {note && <p className="mt-3 text-base break-words whitespace-pre-line text-stone-800 dark:text-stone-100">{t("noteGiven", { note })}</p>}
      {reason && <p className="mt-3 text-base break-words text-stone-700 dark:text-stone-200">{t("reasonGiven", { reason })}</p>}
      {children}
    </li>
  );
}

function useAnswer() {
  const t = useTranslations("proposals");
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const run = (action: () => Promise<Answer>) =>
    startTransition(async () => {
      setError(null);
      const answer = await action().catch(() => ({ ok: false, error: "failed" }) as const);
      if (!answer.ok) setError(t.has(`errors.${answer.error}`) ? t(`errors.${answer.error}`) : t("errors.failed"));
      if (answer.ok || answer.error === "decided") router.refresh();
    });
  const problem = error && (
    <p role="alert" className="mt-3 text-base text-rose-700 dark:text-rose-300">
      {error}
    </p>
  );
  return { run, pending, problem };
}

function Decision({ id }: { id: string }) {
  const t = useTranslations("proposals");
  const { run, pending, problem } = useAnswer();
  const [reason, setReason] = useState("");
  return (
    <div className="mt-4 border-t border-stone-100 pt-4 dark:border-stone-700">
      <label className="block">
        <span className="mb-1 block text-base text-stone-700 dark:text-stone-200">{t("reason")}</span>
        <input value={reason} onChange={(event) => setReason(event.target.value)} maxLength={1000} className="input-base min-h-11 w-full text-base" />
      </label>
      <div className="mt-3 flex flex-wrap gap-3">
        <button type="button" disabled={pending} onClick={() => run(() => answerProposal(id, true, reason))} className="btn-primary min-h-11">
          {t("approve")}
        </button>
        <button type="button" disabled={pending} onClick={() => run(() => answerProposal(id, false, reason))} className="btn min-h-11">
          {t("reject")}
        </button>
      </div>
      {problem}
    </div>
  );
}

function TakeBack({ id }: { id: string }) {
  const t = useTranslations("proposals");
  const { run, pending, problem } = useAnswer();
  return (
    <div className="mt-3">
      <button type="button" disabled={pending} onClick={() => run(() => takeBackProposal(id))} className="btn min-h-11">
        {t("takeBack")}
      </button>
      {problem}
    </div>
  );
}

export default function ProposalList({ toDecide, mine, decided, decides }: { toDecide: Proposal[]; mine: Proposal[]; decided: Proposal[]; decides: boolean }) {
  const t = useTranslations("proposals");
  const open = decides ? toDecide : mine;
  return (
    <div className="space-y-8">
      <section>
        <h2 className="mb-3 font-serif text-xl font-bold text-stone-900 dark:text-stone-100">{t("waiting", { count: open.length })}</h2>
        {open.length === 0 ? (
          <p className="text-base text-stone-600 dark:text-stone-300">{t(decides ? "nothingToDecide" : "nothingSent")}</p>
        ) : (
          <ul className="space-y-4">
            {open.map((proposal) => (
              <Entry key={proposal.id} proposal={proposal}>
                {decides ? <Decision id={proposal.id} /> : <TakeBack id={proposal.id} />}
              </Entry>
            ))}
          </ul>
        )}
      </section>
      {decided.length > 0 && (
        <section>
          <h2 className="mb-3 font-serif text-xl font-bold text-stone-900 dark:text-stone-100">{t("decided")}</h2>
          <ul className="space-y-4">
            {decided.map((proposal) => (
              <Entry key={proposal.id} proposal={proposal} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
