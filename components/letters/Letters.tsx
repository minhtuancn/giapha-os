"use client";

import { Lock, Trash, UsersThree } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useRef, useState, useTransition } from "react";
import { deleteLetter, sendLetter, shareLetter } from "@/app/actions/letters";
import { useDates } from "@/components/DisplayProvider";
import { PageSection } from "@/components/PageFrame";
import type { Letter } from "@/lib/letters/letters";
import { sentence } from "@/utils/plain";

const BEGINNINGS = ["news", "miss", "thanks", "sorry", "ask", "promise"] as const;

/** Letters to somebody who has died: kept to oneself unless shared with the family. */
export default function Letters({ personId, who, letters }: { personId: string; who: string; letters: Letter[] }) {
  const t = useTranslations("letters");
  const show = useDates();
  const paperRef = useRef<HTMLTextAreaElement>(null);
  const [body, setBody] = useState("");
  const [shared, setShared] = useState(false);
  const [said, setSaid] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const run = (action: () => Promise<{ ok: boolean }>, done?: () => void) =>
    startTransition(async () => {
      const { ok } = await action().catch(() => ({ ok: false }));
      setSaid(ok ? null : { ok, text: t("failed") });
      if (ok) done?.();
    });

  return (
    <>
      <PageSection title={t("write")}>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            run(
              () => sendLetter(personId, body, shared),
              () => {
                setBody("");
                setSaid({ ok: true, text: t("kept") });
              },
            );
          }}
        >
          <div role="group" aria-label={t("beginnings")} className="flex flex-wrap gap-2">
            {BEGINNINGS.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setBody((text) => (text.trim() ? `${text.trimEnd()}\n\n` : "") + sentence(t(`begin.${key}`, { who })));
                  paperRef.current?.focus();
                }}
                className="btn min-h-11"
              >
                {t(`about.${key}`)}
              </button>
            ))}
          </div>
          <label className="block">
            <span className="mb-1 block text-base font-semibold text-stone-800 dark:text-stone-100">{t("yourLetter")}</span>
            <textarea ref={paperRef} required rows={8} maxLength={5000} value={body} onChange={(event) => setBody(event.target.value)} placeholder={sentence(t("placeholder", { who }))} className="input-base w-full font-serif text-lg leading-relaxed" />
          </label>
          <label className="flex min-h-11 items-center gap-3 text-base text-stone-800 dark:text-stone-100">
            <input type="checkbox" checked={shared} onChange={(event) => setShared(event.target.checked)} className="size-5 accent-teal-700" />
            {t("shareWithFamily")}
          </label>
          <button type="submit" disabled={pending || !body.trim()} className="btn-primary min-h-11 disabled:opacity-60">
            {t("keep")}
          </button>
          <p role="status" className={`text-base ${said?.ok === false ? "text-rose-700 dark:text-rose-300" : "text-teal-800 dark:text-teal-300"}`}>
            {said?.text}
          </p>
        </form>
      </PageSection>
      {letters.length > 0 && (
        <PageSection title={t("written")}>
          <ul className="divide-y divide-stone-200 dark:divide-stone-700">
            {letters.map((letter) => (
              <li key={letter.id} className="py-4 first:pt-0 last:pb-0">
                <p className="font-serif text-lg leading-relaxed break-words whitespace-pre-line text-stone-800 dark:text-stone-100">{letter.body}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-stone-600 dark:text-stone-300">
                  <span className="flex items-center gap-1.5">
                    {letter.shared ? <UsersThree className="size-4" aria-hidden="true" /> : <Lock className="size-4" aria-hidden="true" />}
                    {[letter.mine ? t(letter.shared ? "sharedByMe" : "onlyMe") : letter.writer || t("someone"), show.day(letter.at)].join(" · ")}
                  </span>
                  {letter.mine && (
                    <span className="ml-auto flex gap-2">
                      <button type="button" disabled={pending} onClick={() => run(() => shareLetter(personId, letter.id, !letter.shared))} className="btn min-h-11">
                        {t(letter.shared ? "unshare" : "share")}
                      </button>
                      <button type="button" disabled={pending} onClick={() => confirm(t("confirmDelete")) && run(() => deleteLetter(personId, letter.id))} aria-label={t("delete")} className="btn min-h-11 min-w-11">
                        <Trash className="size-5" aria-hidden="true" />
                      </button>
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </PageSection>
      )}
    </>
  );
}
