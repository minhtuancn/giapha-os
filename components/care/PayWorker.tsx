"use client";

import { useTranslations } from "next-intl";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import type { Worker } from "@/lib/care/values";
import { bankName, transferNote, vietQr } from "@/lib/pay/vietqr";
import { money } from "./JobFacts";

/** A code any bank app reads, drawn here: the money goes from the family to the worker, this app never holds it. */
export default function PayWorker({ worker, amount, note }: { worker: Worker; amount: number; note: string }) {
  const t = useTranslations("care");
  const [picture, setPicture] = useState("");
  const code = vietQr({ bin: worker.bankBin, account: worker.bankAccount, amount, note });
  useEffect(() => {
    let current = true;
    QRCode.toDataURL(code, { width: 480, margin: 2, errorCorrectionLevel: "M" }).then(
      (url) => current && setPicture(url),
      () => undefined,
    );
    return () => {
      current = false;
    };
  }, [code]);
  const facts = [
    [t("bank"), bankName(worker.bankBin)],
    [t("account"), worker.bankAccount],
    [t("holder"), worker.bankHolder],
    [t("amount"), money(amount)],
    [t("transferNote"), transferNote(note)],
  ].filter(([, value]) => value);
  return (
    <div className="flex flex-wrap items-start gap-4 rounded-2xl bg-stone-100 p-4 dark:bg-stone-800">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {picture && <img src={picture} alt={t("qrAlt", { name: worker.name })} width={240} height={240} className="size-60 rounded-xl bg-white" />}
      <div className="min-w-0 flex-1 basis-56 space-y-3 text-base text-stone-800 dark:text-stone-100">
        <p>{t("qrHint")}</p>
        <dl className="space-y-1">
          {facts.map(([label, value]) => (
            <div key={label} className="flex flex-wrap gap-x-2">
              <dt className="text-stone-600 dark:text-stone-300">{label}:</dt>
              <dd className="font-semibold break-all">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
