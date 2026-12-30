"use client";

import { useTranslations } from "next-intl";
import type { Proposal } from "@/lib/assistant/proposals";
import { useLines } from "./ProposalCard";
import { chosenRows, leftOutKey, type Picks } from "./saveProposal";

interface ManyRowsProps {
  proposal: Extract<Proposal, { kind: "many" }>;
  picks: Picks;
  onPick: (key: string, id: string) => void;
}

/** Everybody a change of many would reach, what is written now and what would be; each can be left out. */
export default function ManyRows({ proposal, picks, onPick }: ManyRowsProps) {
  const t = useTranslations("assistant");
  const lines = useLines();
  const { rows, branches } = proposal;
  const finished = Boolean(proposal.done);
  const written = new Set(proposal.done?.saved);
  const chosen = chosenRows(proposal, picks).length;
  const replaced = rows.filter(({ before }) => lines(before, branches).some(({ value }) => value)).length;
  return (
    <div className="space-y-2">
      {!finished && (
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          <p className="text-sm text-stone-600 dark:text-stone-300">{t("manyHint")}</p>
          <button type="button" onClick={() => rows.forEach((row) => onPick(leftOutKey(proposal, row), chosen === 0 ? "" : "1"))} className="min-h-11 text-sm font-semibold text-teal-800 underline dark:text-teal-300">
            {t(chosen === 0 ? "chooseAll" : "chooseNone")}
          </button>
        </div>
      )}
      {replaced > 0 && !finished && <p className="rounded-xl bg-amber-50 p-2.5 text-sm text-amber-900 dark:bg-amber-900/30 dark:text-amber-200">{t("manyReplaces", { count: replaced })}</p>}
      <ul className="max-h-80 divide-y divide-stone-200 overflow-y-auto rounded-xl border border-stone-200 dark:divide-stone-700 dark:border-stone-700">
        {rows.map((row) => {
          const key = leftOutKey(proposal, row);
          const now = new Map(lines(row.before, branches).map((line) => [line.key, line.value]));
          return (
            <li key={row.id}>
              <label className="flex min-h-11 items-start gap-3 p-2.5">
                <input
                  type="checkbox"
                  checked={finished ? written.has(row.id) : !picks[key]}
                  disabled={finished}
                  onChange={(event) => onPick(key, event.target.checked ? "" : "1")}
                  className="mt-0.5 size-5 shrink-0 accent-teal-700"
                />
                <span className="min-w-0 text-sm text-stone-600 dark:text-stone-300">
                  <span className="font-semibold text-stone-900 dark:text-stone-100">{row.name}</span>
                  {row.about && <span className="block text-xs">{row.about}</span>}
                  {lines(row.fields, branches).map(({ key: field, label, value }) => (
                    <span key={field} className="block break-words">
                      {label}: {now.get(field) && <><s className="text-amber-800 dark:text-amber-300">{now.get(field)}</s> → </>}
                      <span className="font-semibold text-stone-900 dark:text-stone-100">{value || t("emptied")}</span>
                    </span>
                  ))}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
