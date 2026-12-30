"use client";

import { useTranslations } from "next-intl";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { bankName, transferNote, vietQr } from "@/lib/pay/vietqr";
import { money } from "@/utils/money";

interface Props {
  bin: string;
  account: string;
  holder: string;
  /** Left out, whoever pays writes it in. */
  amount?: number;
  note: string;
  hint: string;
  alt: string;
}

/** A VietQR code any bank app reads, drawn here, with the same facts to type in by hand. */
export default function TransferCode({ bin, account, holder, amount = 0, note, hint, alt }: Props) {
  const t = useTranslations("care");
  const [picture, setPicture] = useState("");
  const code = vietQr({ bin, account, amount, note });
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
    [t("bank"), bankName(bin)],
    [t("account"), account],
    [t("holder"), holder],
    [t("amount"), amount ? money(amount) : ""],
    [t("transferNote"), transferNote(note)],
  ].filter(([, value]) => value);
  return (
    <div className="flex flex-wrap items-start gap-4 rounded-2xl bg-stone-100 p-4 dark:bg-stone-800">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {picture && <img src={picture} alt={alt} width={240} height={240} className="size-60 rounded-xl bg-white" />}
      <div className="min-w-0 flex-1 basis-56 space-y-3 text-base text-stone-800 dark:text-stone-100">
        <p>{hint}</p>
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
