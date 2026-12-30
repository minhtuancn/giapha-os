"use client";

import { useTranslations } from "next-intl";
import TransferCode from "@/components/pay/TransferCode";
import type { Worker } from "@/lib/care/values";

/** The money goes from the family to the worker, this app never holds it. */
export default function PayWorker({ worker, amount, note }: { worker: Worker; amount: number; note: string }) {
  const t = useTranslations("care");
  return <TransferCode bin={worker.bankBin} account={worker.bankAccount} holder={worker.bankHolder} amount={amount} note={note} hint={t("qrHint")} alt={t("qrAlt", { name: worker.name })} />;
}
