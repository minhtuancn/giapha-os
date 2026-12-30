"use client";

import { Check, Minus, Plus, X } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { socialRequest } from "@/components/social/request";
import { MOST_GUESTS, type ReplySummary } from "@/lib/events/day";
import { readableError } from "@/utils/readableError";

interface ReplyBarProps {
  familyId: string;
  subject: string;
  occursOn: string;
  /** Of the event, for those who hear the page. */
  name: string;
  initial: ReplySummary;
  /** The names are shown at once. */
  open?: boolean;
  className?: string;
}

const ANSWER = "inline-flex min-h-11 items-center gap-1.5 rounded-full border border-stone-300 px-3.5 text-sm font-semibold text-stone-700 hover:border-teal-500 disabled:opacity-60 dark:border-stone-600 dark:text-stone-200";
const STEP = "flex size-11 items-center justify-center rounded-full border border-stone-300 text-stone-700 disabled:opacity-40 dark:border-stone-600 dark:text-stone-200";

/** "I come" or "I don't" for a day of the family, with how many, and who else comes. */
export default function ReplyBar({ familyId, subject, occursOn, name, initial, open = false, className = "" }: ReplyBarProps) {
  const t = useTranslations("eventReplies");
  const [{ coming, mine, people }, setSummary] = useState(initial);
  const [listed, setListed] = useState(open);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState("");

  const reply = async (isComing: boolean | null, guests = 1) => {
    setBusy(true);
    setFailed("");
    try {
      setSummary(await socialRequest<ReplySummary>(familyId, "/api/v1/event-replies", "PUT", { family_id: familyId, subject, occurs_on: occursOn, is_coming: isComing, guests }));
    } catch (error) {
      setFailed(readableError(error, t("failed")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div role="group" aria-label={t("label", { name })} className={`space-y-2 ${className}`}>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={busy} aria-pressed={mine?.isComing === true} onClick={() => reply(mine?.isComing ? null : true)} className={`${ANSWER} aria-pressed:border-teal-700 aria-pressed:bg-teal-700 aria-pressed:text-white`}>
          <Check weight="bold" className="size-4" aria-hidden="true" />
          {t("coming")}
        </button>
        <button type="button" disabled={busy} aria-pressed={mine?.isComing === false} onClick={() => reply(mine?.isComing === false ? null : false)} className={`${ANSWER} aria-pressed:border-stone-600 aria-pressed:bg-stone-600 aria-pressed:text-white`}>
          <X weight="bold" className="size-4" aria-hidden="true" />
          {t("notComing")}
        </button>
      </div>
      {people.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-stone-600 dark:text-stone-300">
          {mine?.isComing && (
            <div className="flex items-center gap-2">
              <span>{t("howMany")}</span>
              <button type="button" aria-label={t("fewer")} disabled={busy || mine.guests <= 1} onClick={() => reply(true, mine.guests - 1)} className={STEP}>
                <Minus weight="bold" className="size-4" aria-hidden="true" />
              </button>
              <output className="min-w-6 text-center text-base font-bold text-stone-900 dark:text-stone-100">{mine.guests}</output>
              <button type="button" aria-label={t("more")} disabled={busy || mine.guests >= MOST_GUESTS} onClick={() => reply(true, mine.guests + 1)} className={STEP}>
                <Plus weight="bold" className="size-4" aria-hidden="true" />
              </button>
            </div>
          )}
          <button type="button" aria-expanded={listed} onClick={() => setListed(!listed)} className="min-h-11 px-1 text-sm font-medium text-teal-700 hover:underline dark:text-teal-300">
            {t("count", { count: coming })}
          </button>
        </div>
      )}
      {listed && people.length > 0 && (
        <ul className="space-y-1 text-sm text-stone-700 dark:text-stone-200">
          {people.map(({ id, name: who, isComing, guests }) => (
            <li key={id} className="flex items-center gap-2">
              {isComing ? <Check weight="bold" className="size-4 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" /> : <X weight="bold" className="size-4 shrink-0 text-stone-500" aria-hidden="true" />}
              <span className="min-w-0 break-words">{t(isComing ? "oneComing" : "oneNotComing", { name: who ?? t("somebody"), count: guests })}</span>
            </li>
          ))}
        </ul>
      )}
      {failed && (
        <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">
          {failed}
        </p>
      )}
    </div>
  );
}
