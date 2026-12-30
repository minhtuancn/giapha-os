"use client";

import { CheckCircle } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { type ReactNode, useState, useTransition } from "react";
import { beginTransfer, tellSent } from "@/app/actions/payments";
import type { Transfer } from "@/lib/payment/transfers";
import type { Receiver } from "@/lib/payment/values";
import TransferCode from "./TransferCode";

interface Props {
  receiver: Receiver;
  wanted: Parameters<typeof beginTransfer>[0];
  label: ReactNode;
}

/** Shows the code to scan, then lets the payer say that the money was sent. */
export default function BankTransfer({ receiver, wanted, label }: Props) {
  const t = useTranslations("payments");
  const [transfer, setTransfer] = useState<Transfer | null>(null);
  const [sent, setSent] = useState(false);
  const [problem, setProblem] = useState("");
  const [busy, start] = useTransition();
  const begin = () =>
    start(async () => {
      const result = await beginTransfer(wanted).catch(() => ({ ok: false, error: "failed" }) as const);
      setProblem(result.ok ? "" : t(`errors.${result.error}`));
      if (result.ok) setTransfer(result.transfer);
    });
  const said = () =>
    start(async () => {
      const done = transfer && (await tellSent(transfer.id).catch(() => null))?.ok;
      setProblem(done ? "" : t("errors.failed"));
      if (done) setSent(true);
    });

  if (sent) {
    return (
      <p role="status" className="flex items-start gap-2 rounded-xl bg-emerald-50 p-4 text-base font-medium text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100">
        <CheckCircle weight="duotone" className="mt-0.5 size-6 shrink-0" aria-hidden="true" />
        {t("sentThanks")}
      </p>
    );
  }
  return (
    <div className="space-y-4">
      {transfer ? (
        <>
          <TransferCode bin={receiver.bankBin} account={receiver.bankAccount} holder={receiver.bankHolder} amount={transfer.amount} note={transfer.words} hint={t("scanHint")} alt={t("codeAlt")} />
          <button type="button" onClick={said} disabled={busy} className="btn-primary min-h-11 disabled:opacity-60">
            {t("iSent")}
          </button>
        </>
      ) : (
        <button type="button" onClick={begin} disabled={busy} className="btn-primary min-h-11 disabled:opacity-60">
          {label}
        </button>
      )}
      {problem && <p role="alert" className="text-base text-rose-700 dark:text-rose-300">{problem}</p>}
    </div>
  );
}
