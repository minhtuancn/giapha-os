"use client";

import { useTranslations } from "next-intl";
import { type FormEvent, useState, useTransition } from "react";
import { keepReceiver } from "@/app/actions/payments";
import SearchSelect from "@/components/SearchSelect";
import { BANKS } from "@/lib/pay/vietqr";
import type { Receiver } from "@/lib/payment/values";

const choices = BANKS.map(([value, label]) => ({ value, label }));
const labelStyle = "mb-1 block text-base font-semibold text-stone-800 dark:text-stone-100";

export default function ReceiverForm({ receiver }: { receiver: Receiver | null }) {
  const t = useTranslations("payments");
  const [values, setValues] = useState<Receiver>(receiver ?? { bankBin: "", bankAccount: "", bankHolder: "", contact: "" });
  const [outcome, setOutcome] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, start] = useTransition();
  const save = (event: FormEvent) => {
    event.preventDefault();
    start(async () => {
      const result = await keepReceiver({ ...values }).catch(() => ({ ok: false, error: "failed" }) as const);
      setOutcome(result.ok ? { ok: true, text: t("saved") } : { ok: false, text: t(`errors.${result.error}`) });
    });
  };
  const field = (name: "bankAccount" | "bankHolder" | "contact", label: string, maxLength: number) => (
    <label className="block">
      <span className={labelStyle}>{label}</span>
      <input value={values[name]} onChange={(event) => setValues({ ...values, [name]: event.target.value })} maxLength={maxLength} autoComplete="off" className="input-base min-h-11 w-full text-base" />
    </label>
  );
  return (
    <form onSubmit={save} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <span className={labelStyle}>{t("bank")}</span>
          <SearchSelect label={t("bank")} value={values.bankBin} options={choices} empty={t("noBank")} onChange={(bankBin) => setValues({ ...values, bankBin })} />
        </div>
        {field("bankAccount", t("account"), 30)}
        {field("bankHolder", t("holder"), 80)}
        {field("contact", t("contact"), 120)}
      </div>
      {outcome && <p role={outcome.ok ? "status" : "alert"} className={`text-base ${outcome.ok ? "text-emerald-800 dark:text-emerald-200" : "text-rose-700 dark:text-rose-300"}`}>{outcome.text}</p>}
      <button type="submit" disabled={busy} className="btn-primary min-h-11 disabled:opacity-60">
        {t("save")}
      </button>
    </form>
  );
}
