"use client";

import { useTranslations } from "next-intl";
import type { BirthPerson } from "@/lib/tuvi/load";
import { gioiTinhOf, lunarBirthYear } from "@/lib/tuvi/tuoi";
import type { GioiTinh } from "@/lib/tuvi/types";

export const FIELD = "input-base min-h-11 w-full text-base";
export const FIELD_LABEL = "mb-1 block text-sm font-semibold text-stone-700 dark:text-stone-200";
export const THIS_YEAR = new Date().getFullYear();

export interface YearChoice {
  personId: string;
  year: string;
  gender: GioiTinh;
}

export const NO_CHOICE: YearChoice = { personId: "", year: "", gender: 1 };
export const choiceOf = (person: BirthPerson | undefined): YearChoice =>
  person ? { personId: person.id, year: String(lunarBirthYear(person) ?? ""), gender: gioiTinhOf(person.gender) } : NO_CHOICE;

/** The year as a number once it is one that can be reckoned with. */
export function yearOf({ year }: Pick<YearChoice, "year">): number | null {
  const number = Number(year);
  return Number.isInteger(number) && number >= 1000 && number <= THIS_YEAR + 1 ? number : null;
}

/** A member, or anybody by year of birth and gender. */
export default function YearPicker({ label, people, value, onChange }: { label: string; people: BirthPerson[]; value: YearChoice; onChange: (value: YearChoice) => void }) {
  const t = useTranslations("tuVi");
  return (
    <fieldset className="grid grid-cols-2 gap-3 sm:grid-cols-[2fr_1fr_1fr]">
      <legend className="sr-only">{label}</legend>
      <label className="col-span-2 block sm:col-span-1">
        <span className={FIELD_LABEL}>{label}</span>
        <select value={value.personId} onChange={(event) => onChange(choiceOf(people.find(({ id }) => id === event.target.value)))} className={FIELD}>
          <option value="">{t("byHand")}</option>
          {people.map((person) => (
            <option key={person.id} value={person.id}>
              {person.name}
              {person.birthYear ? ` (${person.birthYear})` : ""}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className={FIELD_LABEL}>{t("lunarYear")}</span>
        <input type="number" inputMode="numeric" min={1000} max={THIS_YEAR + 1} value={value.year} onChange={(event) => onChange({ ...value, personId: "", year: event.target.value })} className={FIELD} />
      </label>
      <label className="block">
        <span className={FIELD_LABEL}>{t("gender")}</span>
        <select value={value.gender} onChange={(event) => onChange({ ...value, gender: Number(event.target.value) as GioiTinh })} className={FIELD}>
          <option value={1}>{t("male")}</option>
          <option value={-1}>{t("female")}</option>
        </select>
      </label>
    </fieldset>
  );
}
