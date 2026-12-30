"use client";

import { useTranslations } from "next-intl";
import { type FormEvent, useState } from "react";
import { keepWorker } from "@/app/actions/care";
import SearchSelect from "@/components/SearchSelect";
import type { Worker } from "@/lib/care/values";
import { BANKS } from "@/lib/pay/vietqr";

const EMPTY: Omit<Worker, "id"> = { name: "", phone: "", note: "", bankBin: "", bankAccount: "", bankHolder: "" };
const choices = BANKS.map(([value, label]) => ({ value, label }));
const labelStyle = "mb-1 block text-base font-semibold text-stone-800 dark:text-stone-100";

export default function WorkerForm({ worker, onDone }: { worker?: Worker; onDone: () => void }) {
  const t = useTranslations("care");
  const [values, setValues] = useState(worker ?? EMPTY);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const field = (name: "name" | "phone" | "bankAccount" | "bankHolder" | "note", label: string, more: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="block">
      <span className={labelStyle}>{label}</span>
      <input {...more} value={values[name]} onChange={(event) => setValues({ ...values, [name]: event.target.value })} className="input-base min-h-11 w-full text-base" />
    </label>
  );
  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const result = await keepWorker(worker?.id ?? null, { ...values }).catch(() => ({ ok: false, error: "failed" }) as const);
    setBusy(false);
    if (result.ok) onDone();
    else setProblem(t(`errors.${result.error}`));
  };
  return (
    <form onSubmit={save} className="space-y-4 rounded-2xl bg-stone-100 p-4 dark:bg-stone-800">
      <div className="grid gap-4 sm:grid-cols-2">
        {field("name", t("workerName"), { required: true, maxLength: 80 })}
        {field("phone", t("phone"), { type: "tel", inputMode: "tel", maxLength: 20 })}
        <div>
          <span className={labelStyle}>{t("bank")}</span>
          <SearchSelect label={t("bank")} value={values.bankBin} options={choices} empty={t("noBank")} onChange={(bankBin) => setValues({ ...values, bankBin })} />
        </div>
        {field("bankAccount", t("account"), { maxLength: 30, autoComplete: "off" })}
        {field("bankHolder", t("holder"), { maxLength: 80, autoComplete: "off" })}
        {field("note", t("workerNote"), { maxLength: 300, placeholder: t("workerNoteHint") })}
      </div>
      {problem && <p role="alert" className="text-base text-rose-700 dark:text-rose-300">{problem}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy} className="btn-primary min-h-11 disabled:opacity-60">
          {t("saveWorker")}
        </button>
        <button type="button" onClick={onDone} className="btn min-h-11">
          {t("close")}
        </button>
      </div>
    </form>
  );
}
