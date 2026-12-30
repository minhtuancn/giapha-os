"use client";

import { X } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import SearchSelect, { peopleChoices } from "@/components/SearchSelect";
import type { BranchPerson } from "@/lib/branches/summary";
import { apiClient } from "@/utils/api/client";
import { readableError } from "@/utils/readableError";

type Member = Pick<BranchPerson, "id" | "full_name" | "birth_year">;

interface BranchMembersProps {
  branchId: string;
  generations: Array<{ generation: number | null; members: Member[] }>;
  /** Those who are not in this branch, for editors; the name of their own branch beside them. */
  others: Array<Member & { branch: string | null }> | null;
}

/** Who is in a branch, one generation after the other. */
export default function BranchMembers({ branchId, generations, others }: BranchMembersProps) {
  const t = useTranslations("branches");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  const [chosen, setChosen] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const change = async (what: "add" | "remove", id: string) => {
    setBusy(true);
    setError("");
    const answer = await apiClient.post(`/api/v1/branches/${branchId}/members`, { [what]: [id] });
    setBusy(false);
    if (answer.error) return setError(readableError(answer.error, tCommon("actionFailed")));
    setChosen("");
    startRefresh(() => router.refresh());
  };
  const branchOf = new Map(others?.map(({ id, branch }) => [id, branch]));

  return (
    <div className="space-y-5">
      {others && (
        <div className="flex flex-col gap-2 sm:flex-row">
          <SearchSelect label={t("addMember")} value={chosen} onChange={setChosen} placeholder={t("addMember")} options={peopleChoices(others).map((choice) => ({ ...choice, hint: branchOf.get(choice.value) ?? undefined }))} className="input-base min-h-11 w-full text-base sm:max-w-sm" />
          <button type="button" disabled={!chosen || busy || refreshing} onClick={() => change("add", chosen)} className="btn-primary min-h-11">{t("addToBranch")}</button>
        </div>
      )}
      {error && <p role="alert" className="text-base text-rose-700 dark:text-rose-300">{error}</p>}
      {!generations.length && <p className="text-base text-stone-600 dark:text-stone-300">{t("noMembers")}</p>}
      {generations.map(({ generation, members }) => (
        <section key={generation ?? "none"}>
          <h3 className="mb-2 font-semibold text-stone-800 dark:text-stone-100">{generation ? t("oneGeneration", { from: generation }) : t("noGeneration")} <span className="font-normal text-stone-600 dark:text-stone-300">({members.length})</span></h3>
          <ul className="flex flex-wrap gap-2">
            {members.map((person) => (
              <li key={person.id} className="inline-flex items-center rounded-full border border-stone-200 bg-stone-50 dark:border-stone-600 dark:bg-stone-700">
                <Link href={`/dashboard/members/${person.id}`} className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-base text-stone-800 hover:text-teal-700 hover:underline dark:text-stone-100 dark:hover:text-teal-300">
                  {person.full_name}
                  {person.birth_year && <span className="text-sm text-stone-600 dark:text-stone-300">{person.birth_year}</span>}
                </Link>
                {others && <button type="button" disabled={busy || refreshing} onClick={() => change("remove", person.id)} aria-label={t("takeOut", { name: person.full_name })} className="flex size-11 items-center justify-center rounded-full text-stone-600 hover:bg-stone-200 dark:text-stone-300 dark:hover:bg-stone-600"><X weight="bold" className="size-4" /></button>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
