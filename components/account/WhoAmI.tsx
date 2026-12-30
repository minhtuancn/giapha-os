"use client";

import { CheckCircle, HourglassMedium, UserCircle } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { claimMyself, leavePerson } from "@/app/actions/account";
import SearchSelect from "@/components/SearchSelect";
import type { Candidate, Self } from "@/lib/proposals/server";

/** Which person of the genealogy the account is, or a question to find out. */
export default function WhoAmI({ person, waiting, people, likely }: Self) {
  const t = useTranslations("whoAmI");
  const router = useRouter();
  const [picked, setPicked] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const claim = (id: string) =>
    startTransition(async () => {
      setError(null);
      const answer = await claimMyself(id).catch(() => ({ ok: false, error: "failed" }) as const);
      if (answer.ok) router.refresh();
      else setError(t.has(`errors.${answer.error}`) ? t(`errors.${answer.error}`) : t("errors.failed"));
    });
  const leave = () =>
    startTransition(async () => {
      setError(null);
      const { error: failed } = await leavePerson().catch(() => ({ error: t("errors.failed") }));
      if (failed) setError(failed);
      else router.refresh();
    });

  const about = ({ birthYear, hint }: Candidate) => [birthYear && t("born", { year: birthYear }), hint && t("childOf", { names: hint })].filter(Boolean).join(" · ");
  const problem = error && (
    <p role="alert" className="mt-3 text-base text-rose-700 dark:text-rose-300">
      {error}
    </p>
  );

  if (person || waiting) {
    const Mark = person ? CheckCircle : HourglassMedium;
    return (
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <Mark weight="duotone" className={`size-8 shrink-0 ${person ? "text-teal-600 dark:text-teal-400" : "text-amber-600 dark:text-amber-400"}`} aria-hidden="true" />
          <p className="min-w-0 flex-1 text-base text-stone-800 dark:text-stone-100">
            {person ? t.rich("linked", { name: person.name, person: (chunks) => <Link href={`/dashboard/members/${person.id}`} className="font-semibold text-teal-800 underline dark:text-teal-300">{chunks}</Link> }) : t("waiting", { name: waiting! })}
          </p>
          <button type="button" onClick={leave} disabled={pending} className="btn min-h-11">
            {t(person ? "notMe" : "takeBack")}
          </button>
        </div>
        {problem}
      </div>
    );
  }

  if (people.length === 0) return <p className="text-base text-stone-600 dark:text-stone-300">{t("nobody")}</p>;

  return (
    <div>
      {likely.length > 0 && (
        <ul className="mb-4 space-y-2">
          {people
            .filter(({ id }) => likely.includes(id))
            .map((one) => (
              <li key={one.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-teal-200 bg-teal-50 p-3 dark:border-teal-800 dark:bg-teal-900/30">
                <UserCircle weight="duotone" className="size-8 shrink-0 text-teal-700 dark:text-teal-300" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-semibold text-stone-900 dark:text-stone-100">{one.name}</span>
                  <span className="block text-sm text-stone-700 dark:text-stone-200">{about(one)}</span>
                </span>
                <button type="button" onClick={() => claim(one.id)} disabled={pending} className="btn-primary min-h-11">
                  {t("itsMe")}
                </button>
              </li>
            ))}
        </ul>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="min-w-0 flex-1">
          <span className="mb-1 block text-base font-semibold text-stone-800 dark:text-stone-100">{t(likely.length ? "orChoose" : "choose")}</span>
          <SearchSelect value={picked} onChange={setPicked} placeholder={t("choosePlaceholder")} options={people.map((one) => ({ value: one.id, label: one.name, hint: about(one) }))} />
        </label>
        <button type="button" onClick={() => claim(picked)} disabled={!picked || pending} className="btn-primary min-h-11 disabled:opacity-60">
          {t("itsMe")}
        </button>
      </div>
      {problem}
    </div>
  );
}
