"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { type FormEvent, useState, useTransition } from "react";
import { sendProposal } from "@/app/actions/proposals";
import PlaceInput from "@/components/PlaceInput";
import HourSelect from "@/components/tuvi/HourSelect";
import { DATE_PARTS, type DateField, type Values } from "@/lib/proposals/fields";

const input = "input-base min-h-11 w-full text-base";
const heading = "mb-1 block text-base font-semibold text-stone-800 dark:text-stone-100";

/** What a member thinks should be different. Only what was changed is sent, and somebody of the family approves it. */
export default function SuggestForm({ personId, person }: { personId: string; person: Values }) {
  const t = useTranslations("proposals");
  const tField = useTranslations("history.fields");
  const tGender = useTranslations("history.gender");
  const [values, setValues] = useState(person);
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const change = (column: string, value: Values[string]) => setValues((all) => ({ ...all, [column]: value }));

  const send = (event: FormEvent) => {
    event.preventDefault();
    startTransition(async () => {
      setError(null);
      const changed = Object.fromEntries(Object.entries(values).filter(([column, value]) => value !== person[column]));
      const answer = await sendProposal(personId, changed, note).catch(() => ({ ok: false, error: "failed" }) as const);
      if (answer.ok) setSent(true);
      else setError(t.has(`errors.${answer.error}`) ? t(`errors.${answer.error}`) : t("errors.failed"));
    });
  };

  if (sent) {
    return (
      <div role="status" className="card-base space-y-4 p-6">
        <p className="text-base text-stone-800 dark:text-stone-100">{t("sent")}</p>
        <div className="flex flex-wrap gap-3">
          <Link href={`/dashboard/members/${personId}`} className="btn-primary min-h-11">
            {t("backToPerson")}
          </Link>
          <Link href="/dashboard/proposals" className="btn min-h-11">
            {t("seeMine")}
          </Link>
        </div>
      </div>
    );
  }

  const text = (column: string) => (
    <label className="block">
      <span className={heading}>{tField(column)}</span>
      <input value={String(values[column] ?? "")} onChange={(event) => change(column, event.target.value)} maxLength={200} required={column === "full_name"} className={input} />
    </label>
  );
  const date = (field: DateField) => (
    <fieldset>
      <legend className={heading}>{tField(field)}</legend>
      <div className="grid grid-cols-3 gap-2">
        {DATE_PARTS[field].map((column, index) => {
          const part = (["day", "month", "year"] as const)[index];
          return (
            <input
              key={column}
              type="number"
              inputMode="numeric"
              aria-label={`${tField(field)}: ${t(part)}`}
              placeholder={t(part)}
              min={1}
              max={[field === "lunar_death" ? 30 : 31, 12, 2200][index]}
              value={values[column] === null ? "" : String(values[column])}
              onChange={(event) => change(column, event.target.value === "" ? null : Number(event.target.value))}
              className={input}
            />
          );
        })}
      </div>
    </fieldset>
  );

  return (
    <form onSubmit={send} className="card-base space-y-5 p-4 sm:p-6">
      <div className="grid gap-5 sm:grid-cols-2">
        {text("full_name")}
        {text("other_names")}
        <label className="block">
          <span className={heading}>{tField("gender")}</span>
          <select value={String(values.gender ?? "")} onChange={(event) => change("gender", event.target.value)} className={input}>
            <option value="male">{tGender("male")}</option>
            <option value="female">{tGender("female")}</option>
            {!["male", "female"].includes(String(person.gender)) && <option value={String(person.gender ?? "")}>—</option>}
          </select>
        </label>
        <label className="block">
          <span className={heading}>{tField("birth_hour")}</span>
          <HourSelect value={values.birth_hour as number | null} onChange={(hour) => change("birth_hour", hour)} className={input} />
        </label>
        {date("birth")}
        <div>
          <label htmlFor="suggest-birthplace" className={heading}>
            {tField("place_of_birth")}
          </label>
          <PlaceInput id="suggest-birthplace" value={String(values.place_of_birth ?? "")} onChange={(place) => change("place_of_birth", place)} maxLength={300} />
        </div>
      </div>
      <label className="flex min-h-11 items-center gap-3 text-base font-semibold text-stone-800 dark:text-stone-100">
        <input type="checkbox" checked={Boolean(values.is_deceased)} onChange={(event) => change("is_deceased", event.target.checked)} className="size-5 accent-teal-600" />
        {tField("is_deceased")}
      </label>
      {Boolean(values.is_deceased) && (
        <div className="grid gap-5 sm:grid-cols-2">
          {date("death")}
          {date("lunar_death")}
        </div>
      )}
      <label className="block">
        <span className={heading}>{tField("note")}</span>
        <textarea value={String(values.note ?? "")} onChange={(event) => change("note", event.target.value)} maxLength={5000} rows={4} className="input-base w-full text-base" />
      </label>
      <label className="block">
        <span className={heading}>{t("why")}</span>
        <textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={1000} rows={2} placeholder={t("whyPlaceholder")} className="input-base w-full text-base" />
      </label>
      <button type="submit" disabled={pending} className="btn-primary min-h-11 disabled:opacity-60">
        {t("send")}
      </button>
      {error && (
        <p role="alert" className="text-base text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}
    </form>
  );
}
