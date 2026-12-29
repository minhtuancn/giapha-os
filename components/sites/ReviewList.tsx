"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { type ReactNode, useState, useTransition } from "react";
import { decideProposal } from "@/app/actions/sites";
import { mapUrl } from "@/lib/graves/format";
import type { Proposal, SiteGraveValues, SiteValues } from "@/lib/sites/values";

const card = "rounded-3xl border border-stone-200 bg-white p-5 dark:border-stone-700 dark:bg-stone-900";

/** What was written, field by field; for a change to a cemetery also what it said before. */
function Facts({ proposal: { kind, values, before } }: { proposal: Proposal }) {
  const t = useTranslations("sites");
  const tCemetery = useTranslations("cemeteries");
  const rows = (from: SiteValues | SiteGraveValues): Array<[string, string]> => {
    const place: [string, string] = [t("position"), from.lat !== null && from.lng !== null ? `${from.lat}, ${from.lng}` : ""];
    if (kind === "grave") {
      const grave = from as SiteGraveValues;
      return [[t("personName"), grave.name], [t("birthYear"), String(grave.birthYear ?? "")], [t("deathYear"), String(grave.deathYear ?? "")], [t("graveNote"), grave.note], place];
    }
    const site = from as SiteValues;
    return [[tCemetery("name"), site.name], [tCemetery("address"), site.address], [tCemetery("kind"), tCemetery(`kinds.${site.kind}`)], [t("about"), site.description], place];
  };
  const old = before && new Map(rows(before));
  return (
    <dl className="mt-3 grid gap-3 sm:grid-cols-2">
      {rows(values)
        .filter(([label, value]) => (old ? old.get(label) !== value : value))
        .map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-sm text-stone-600 dark:text-stone-300">{label}</dt>
            {old?.get(label) && <dd className="text-base break-words text-stone-600 line-through dark:text-stone-300">{old.get(label)}</dd>}
            <dd className="text-base font-semibold break-words text-stone-900 dark:text-stone-100">
              {label === t("position") && values.lat !== null && values.lng !== null ? (
                <a href={mapUrl(values.lat, values.lng)} target="_blank" rel="noopener noreferrer" className="text-teal-800 underline dark:text-teal-300">
                  {value}
                </a>
              ) : (
                value || "—"
              )}
            </dd>
          </div>
        ))}
    </dl>
  );
}

function Entry({ proposal, children }: { proposal: Proposal; children?: ReactNode }) {
  const t = useTranslations("sites");
  const format = useFormatter();
  return (
    <li className={card}>
      <p className="text-base font-bold text-stone-900 dark:text-stone-100">
        {t(`kinds.${proposal.kind}`)}
        {proposal.site && (
          <>
            {": "}
            <Link href={`/nghia-trang/${proposal.site.id}`} className="text-teal-800 hover:underline dark:text-teal-300">
              {proposal.site.name}
            </Link>
          </>
        )}
      </p>
      <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">
        {[proposal.by || t("someone"), format.dateTime(new Date(proposal.at), { dateStyle: "medium" }), t(`status.${proposal.status}`)].join(" · ")}
      </p>
      <Facts proposal={proposal} />
      {proposal.reason && <p className="mt-3 text-base break-words text-stone-700 dark:text-stone-200">{t("reasonGiven", { reason: proposal.reason })}</p>}
      {children}
    </li>
  );
}

function Decision({ proposal }: { proposal: Proposal }) {
  const t = useTranslations("sites");
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const decide = (approve: boolean) =>
    startTransition(async () => {
      const result = await decideProposal(proposal.id, approve, reason).catch(() => ({ ok: false, error: "failed" }) as const);
      if (result.ok) router.refresh();
      else setError(t(`errors.${result.error}`));
    });
  return (
    <div className="mt-4 space-y-3">
      <input type="text" maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} aria-label={t("reason")} placeholder={t("reason")} className="input-base min-h-11 w-full text-base" />
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={pending} onClick={() => decide(true)} className="btn-primary min-h-11 disabled:opacity-60">
          {t("approve")}
        </button>
        <button type="button" disabled={pending} onClick={() => decide(false)} className="btn min-h-11 text-rose-700 disabled:opacity-60 dark:text-rose-300">
          {t("reject")}
        </button>
      </div>
      {error && (
        <p role="alert" className="text-base text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}
    </div>
  );
}

/** What people sent in about shared cemeteries, to decide on and to look back at. */
export default function ReviewList({ waiting, mine, decided }: { waiting: Proposal[]; mine: Proposal[]; decided: Proposal[] }) {
  const t = useTranslations("sites");
  return (
    <div className="space-y-10">
      <section aria-labelledby="review-waiting">
        <h2 id="review-waiting" className="text-lg font-bold text-stone-900 dark:text-stone-100">
          {t("waiting", { count: waiting.length })}
        </h2>
        {waiting.length === 0 && <p className="mt-2 text-base text-stone-600 dark:text-stone-300">{t("nothingWaiting")}</p>}
        <ul className="mt-3 grid gap-4 lg:grid-cols-2">
          {waiting.map((proposal) => (
            <Entry key={proposal.id} proposal={proposal}>
              <Decision proposal={proposal} />
            </Entry>
          ))}
        </ul>
      </section>
      {[
        { key: "mine", list: mine },
        { key: "decided", list: decided },
      ].map(
        ({ key, list }) =>
          list.length > 0 && (
            <section key={key} aria-labelledby={`review-${key}`}>
              <h2 id={`review-${key}`} className="text-lg font-bold text-stone-900 dark:text-stone-100">
                {t(key)}
              </h2>
              <ul className="mt-3 grid gap-4 lg:grid-cols-2">
                {list.map((proposal) => (
                  <Entry key={proposal.id} proposal={proposal} />
                ))}
              </ul>
            </section>
          ),
      )}
    </div>
  );
}
