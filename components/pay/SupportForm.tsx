"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { type Receiver, SUPPORT_AMOUNTS } from "@/lib/payment/values";
import { money } from "@/utils/money";
import BankTransfer from "./BankTransfer";

export default function SupportForm({ receiver, ownName }: { receiver: Receiver; ownName: string }) {
  const t = useTranslations("payments");
  const [amount, setAmount] = useState(SUPPORT_AMOUNTS[1]);
  const [other, setOther] = useState("");
  const [note, setNote] = useState("");
  const [showName, setShowName] = useState(false);
  const [name, setName] = useState(ownName);
  const chosen = other ? Number(other.replace(/\D/g, "")) : amount;
  const wanted = { amount: chosen, note, name: showName ? name.trim() : "" };
  return (
    <div className="space-y-4">
      <fieldset>
        <legend className="mb-2 text-base font-semibold text-stone-800 dark:text-stone-100">{t("howMuch")}</legend>
        <div className="flex flex-wrap gap-2">
          {SUPPORT_AMOUNTS.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={!other && amount === value}
              onClick={() => {
                setAmount(value);
                setOther("");
              }}
              className={`min-h-11 rounded-full border px-4 text-base font-semibold ${!other && amount === value ? "border-teal-700 bg-teal-700 text-white" : "border-stone-300 text-stone-800 hover:bg-stone-100 dark:border-stone-600 dark:text-stone-100 dark:hover:bg-stone-700"}`}
            >
              {money(value)}
            </button>
          ))}
          <input value={other} onChange={(event) => setOther(event.target.value)} inputMode="numeric" maxLength={12} aria-label={t("otherAmount")} placeholder={t("otherAmount")} className="input-base min-h-11 w-40 text-base" />
        </div>
      </fieldset>
      <label className="block">
        <span className="mb-1 block text-base font-semibold text-stone-800 dark:text-stone-100">{t("message")}</span>
        <input value={note} onChange={(event) => setNote(event.target.value)} maxLength={200} className="input-base min-h-11 w-full text-base" />
      </label>
      <label className="flex min-h-11 items-center gap-3 text-base text-stone-800 dark:text-stone-100">
        <input type="checkbox" checked={showName} onChange={(event) => setShowName(event.target.checked)} className="size-5 accent-teal-700" />
        {t("showName")}
      </label>
      {showName && (
        <label className="block">
          <span className="mb-1 block text-base font-semibold text-stone-800 dark:text-stone-100">{t("nameToShow")}</span>
          <input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} autoComplete="name" className="input-base min-h-11 w-full text-base" />
        </label>
      )}
      {/* Another amount or message is another transfer: the code on the screen no longer holds. */}
      {showName && !wanted.name ? <p className="text-base text-stone-600 dark:text-stone-300">{t("nameFirst")}</p> : <BankTransfer key={JSON.stringify(wanted)} receiver={receiver} wanted={wanted} label={t("makeCode")} />}
    </div>
  );
}
