"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import Elsewhere from "@/components/relatives/Elsewhere";
import type { KinPerson } from "@/lib/family/kin";
import { plainText, type Candidate, type LinkPerson, type Role } from "@/lib/kinship/links";

export const FIELD =
  "block min-h-12 w-full rounded-xl border border-stone-300 bg-white px-4 text-base text-stone-900 placeholder-stone-500 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 dark:border-stone-600 dark:bg-stone-900 dark:text-stone-100 dark:placeholder-stone-400";
const VISIBLE = 40;

export function Years({ person }: { person: LinkPerson }) {
  const t = useTranslations("linkRelatives");
  return (
    <span className="shrink-0 text-sm text-stone-600 dark:text-stone-300">
      {person.birth_year || person.death_year
        ? `${person.birth_year ?? "?"}${person.death_year ? ` – ${person.death_year}` : ""}`
        : t("noYear")}
    </span>
  );
}

/** The people who may take one role; children are ticked, the others are taken with one tap. */
export default function RelativePicker({
  role,
  options,
  spouses,
  busy,
  onChoose,
  onCancel,
  onElsewhere,
}: {
  role: Role;
  options: Candidate[];
  /** Possible second parents of the chosen children. */
  spouses: LinkPerson[];
  busy: boolean;
  onChoose: (ids: string[], coParentId?: string) => void;
  onCancel: () => void;
  /** Someone from another family of the user, now also in this one. */
  onElsewhere: (person: KinPerson, coParentId?: string) => void;
}) {
  const t = useTranslations("linkRelatives");
  const [term, setTerm] = useState("");
  const [ticked, setTicked] = useState<string[]>([]);
  // With several spouses only the user knows whose children these are.
  const [coParentId, setCoParentId] = useState(spouses.length === 1 ? spouses[0].id : "");
  const inputRef = useRef<HTMLInputElement>(null);
  const many = role === "child";

  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
    inputRef.current?.closest("fieldset")?.scrollIntoView({ block: "nearest" });
  }, []);

  const found = options.filter(({ person }) => plainText(person.full_name).includes(plainText(term)));

  const gap = ({ olderBy }: Candidate) =>
    olderBy === null ? null : olderBy === 0 ? t("sameAge") : olderBy > 0 ? t("older", { count: olderBy }) : t("younger", { count: -olderBy });

  const text = (option: Candidate) => (
    <span className="min-w-0 flex-1">
      <span className="block text-base font-semibold text-stone-800 dark:text-stone-100">{option.person.full_name}</span>
      <span className="flex flex-wrap gap-x-2 text-sm text-stone-600 dark:text-stone-300">
        <Years person={option.person} />
        {gap(option) && <span className={option.plausible ? "" : "font-semibold text-amber-800 dark:text-amber-300"}>· {gap(option)}</span>}
        {option.close && <span className="font-semibold text-teal-700 dark:text-teal-300">· {t(`close.${role}`)}</span>}
      </span>
    </span>
  );
  const row = "flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-teal-50 dark:hover:bg-teal-900/30";

  return (
    <fieldset disabled={busy} className="mt-2 rounded-xl border-2 border-teal-600 p-3 disabled:opacity-60">
      <legend className="px-2 text-base font-semibold text-teal-800 dark:text-teal-200">{t(`add.${role}`)}</legend>
      <input
        ref={inputRef}
        type="search"
        value={term}
        onChange={(e) => setTerm(e.target.value)}
        aria-label={t("search")}
        placeholder={t("search")}
        className={FIELD}
      />
      {found.length === 0 && <p className="py-4 text-center text-base text-stone-600 dark:text-stone-300">{t("nobodyFound")}</p>}
      <ul className="mt-2 max-h-80 overflow-y-auto">
        {found.slice(0, VISIBLE).map((option) => {
          const { id } = option.person;
          return (
            <li key={id}>
              {many ? (
                <label className={row}>
                  <input
                    type="checkbox"
                    checked={ticked.includes(id)}
                    onChange={(e) => setTicked(e.target.checked ? [...ticked, id] : ticked.filter((other) => other !== id))}
                    className="size-6 shrink-0 accent-teal-700"
                  />
                  {text(option)}
                </label>
              ) : (
                <button type="button" onClick={() => onChoose([id])} className={row}>
                  {text(option)}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {found.length > VISIBLE && <p className="pt-2 text-sm text-stone-600 dark:text-stone-300">{t("typeToFind", { count: found.length - VISIBLE })}</p>}

      <Elsewhere query={term} excludeIds={[]} onFound={(person) => onElsewhere(person, coParentId || undefined)} />

      {many && spouses.length > 0 && (
        <label className="mt-3 block text-base font-semibold text-stone-700 dark:text-stone-200">
          {t("coParent")}
          <select value={coParentId} onChange={(e) => setCoParentId(e.target.value)} className={`${FIELD} mt-1 font-normal`}>
            <option value="">{t("coParentNone")}</option>
            {spouses.map((spouse) => (
              <option key={spouse.id} value={spouse.id}>{spouse.full_name}</option>
            ))}
          </select>
        </label>
      )}
      <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" onClick={onCancel} className="btn-secondary min-h-12 text-base">{t("cancel")}</button>
        {many && (
          <button type="button" disabled={ticked.length === 0} onClick={() => onChoose(ticked, coParentId || undefined)} className="btn-primary min-h-12 text-base disabled:opacity-50">
            {busy ? t("saving") : t("linkChildren", { count: ticked.length })}
          </button>
        )}
      </div>
    </fieldset>
  );
}
