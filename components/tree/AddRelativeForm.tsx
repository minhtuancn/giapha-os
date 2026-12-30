"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useState, type FormEvent } from "react";
import { FIELD } from "@/components/relatives/RelativePicker";
import type { LinkPerson, Role } from "@/lib/kinship/links";
import type { Person } from "@/types";
import { apiClient } from "@/utils/api/client";

interface AddRelativeFormProps {
  person: Person;
  role: Role;
  /** Parents already recorded: a new parent is married to them. */
  otherParents: LinkPerson[];
  /** Who may be the other parent of a new child. */
  spouses: LinkPerson[];
  onCancel: () => void;
  onSaved: (name: string) => void;
}

/** What one needs to know to put a new person in the tree; the rest can be added later. */
export default function AddRelativeForm({ person, role, otherParents, spouses, onCancel, onSaved }: AddRelativeFormProps) {
  const t = useTranslations("personQuick");
  const known = role === "father" ? "male" : role === "mother" ? "female" : role === "spouse" ? { male: "female", female: "male", other: "" }[person.gender] : "";
  const [name, setName] = useState("");
  const [gender, setGender] = useState(known ?? "");
  const [birthYear, setBirthYear] = useState("");
  const [deceased, setDeceased] = useState(false);
  const [deathYear, setDeathYear] = useState("");
  // With several spouses only the user knows whose child this is.
  const [coParent, setCoParent] = useState(spouses.length === 1 ? spouses[0].id : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Many families do not give a child the name of an ancestor; said once the name is typed, never in the way.
  const [namesakes, setNamesakes] = useState<{ name: string; of: string[] } | null>(null);
  const parents = [person.id, ...(coParent ? [coParent] : [])].join(",");
  const asked = role === "child" && !deceased && name.trim().includes(" ") ? name.trim() : "";
  useEffect(() => {
    if (!asked) return;
    let current = true;
    const timer = setTimeout(async () => {
      const { data } = await apiClient.get(`/api/v1/persons/namesakes?${new URLSearchParams({ name: asked, parents })}`);
      if (current) setNamesakes({ name: asked, of: (data as { names?: string[] } | null)?.names ?? [] });
    }, 500);
    return () => { current = false; clearTimeout(timer); };
  }, [asked, parents]);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (birthYear && deathYear && Number(deathYear) < Number(birthYear)) return setError(t("errorYears"));
    setBusy(true);
    setError(null);
    const step = role === "child" ? 1 : role === "spouse" ? 0 : -1;
    const generation = person.generation != null && person.generation + step > 0 ? person.generation + step : null;
    const res = await apiClient.post("/api/v1/persons", {
      full_name: name.trim(),
      gender,
      birth_year: birthYear ? Number(birthYear) : null,
      is_deceased: deceased,
      death_year: deceased && deathYear ? Number(deathYear) : null,
      generation,
      branch_id: person.branch_id ?? null,
      is_in_law: role === "spouse" && !person.is_in_law,
      ...(role === "child" && { parent_ids: [person.id, ...(coParent ? [coParent] : [])] }),
      ...(role === "spouse" && { spouse_id: person.id }),
      ...((role === "father" || role === "mother") && { child_id: person.id, spouse_id: otherParents[0]?.id ?? null }),
    });
    setBusy(false);
    if (res.error) setError(t(res.error.code === "PLAN_LIMIT" ? "errorLimit" : "errorSave"));
    else onSaved(name.trim());
  };

  const label = "block text-base font-semibold text-stone-700 dark:text-stone-200";
  const year = { type: "number", inputMode: "numeric", min: 1, max: new Date().getFullYear() } as const;

  return (
    <form onSubmit={save} className="mt-3 space-y-3">
      <h3 className="text-base font-bold text-stone-800 dark:text-stone-100">{t(`title.${role}`, { name: person.full_name })}</h3>
      <label className={label}>
        {t("name")}
        {/* Opened by a tap on "add": the name is what comes next. */}
        <input autoFocus required maxLength={200} value={name} onChange={(e) => setName(e.target.value)} className={`${FIELD} mt-1`} />
      </label>
      {namesakes?.name === asked && namesakes.of.length > 0 && <p role="status" className="rounded-xl bg-amber-50 px-3 py-2 text-base text-amber-900 dark:bg-amber-900/30 dark:text-amber-100">{t("namesake", { names: namesakes.of.join(", ") })}</p>}
      {!known && (
        <fieldset>
          <legend className={label}>{t("gender")}</legend>
          <div className="mt-1 grid grid-cols-2 gap-2">
            {(["male", "female"] as const).map((value) => (
              <label
                key={value}
                className="flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border border-stone-300 px-4 text-base has-checked:border-teal-600 has-checked:bg-teal-50 dark:border-stone-600 dark:has-checked:bg-teal-900/40"
              >
                <input type="radio" name="gender" required value={value} checked={gender === value} onChange={() => setGender(value)} className="size-4 accent-teal-700" />
                {t(value)}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <div className="grid grid-cols-2 gap-2">
        <label className={label}>
          {t("birthYear")}
          <input {...year} value={birthYear} onChange={(e) => setBirthYear(e.target.value)} className={`${FIELD} mt-1`} />
        </label>
        {deceased && (
          <label className={label}>
            {t("deathYear")}
            <input {...year} value={deathYear} onChange={(e) => setDeathYear(e.target.value)} className={`${FIELD} mt-1`} />
          </label>
        )}
      </div>
      <label className="flex min-h-11 items-center gap-3 text-base text-stone-700 dark:text-stone-200">
        <input type="checkbox" checked={deceased} onChange={(e) => setDeceased(e.target.checked)} className="size-5 accent-teal-700" />
        {t("isDeceased")}
      </label>
      {role === "child" && spouses.length > 0 && (
        <label className={label}>
          {t("otherParent")}
          <select value={coParent} onChange={(e) => setCoParent(e.target.value)} className={`${FIELD} mt-1`}>
            <option value="">{t("unknownParent")}</option>
            {spouses.map((spouse) => (
              <option key={spouse.id} value={spouse.id}>
                {spouse.full_name}
              </option>
            ))}
          </select>
        </label>
      )}
      {error && (
        <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-base font-medium text-rose-800 dark:bg-rose-900/30 dark:text-rose-200">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button type="button" onClick={onCancel} disabled={busy} className="btn-secondary min-h-12 flex-1 text-base">
          {t("cancel")}
        </button>
        <button type="submit" disabled={busy} className="btn-primary min-h-12 flex-1 text-base">
          {busy ? t("saving") : t("save")}
        </button>
      </div>
      <Link href={`/dashboard/link-relatives?person=${person.id}`} className="inline-flex min-h-11 items-center text-base text-teal-800 underline dark:text-teal-300">
        {t("alreadyMember")}
      </Link>
    </form>
  );
}
