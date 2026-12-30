"use client";

import { Check, ShareNetwork } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";

export default function ReferralLink({ url, brought }: { url: string; brought: number }) {
  const t = useTranslations("payments");
  const [copied, setCopied] = useState(false);
  const share = async () => {
    if (navigator.share) {
      // Closing the menu of the phone is no failure.
      await navigator.share({ text: t("referralText"), url }).catch(() => undefined);
      return;
    }
    await navigator.clipboard.writeText(url).then(() => setCopied(true), () => prompt(t("copyByHand"), url));
  };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <input readOnly value={url} aria-label={t("referralLink")} onFocus={(event) => event.target.select()} className="input-base min-h-11 min-w-0 flex-1 basis-64 text-base" />
        <button type="button" onClick={share} className="btn min-h-11 gap-2">
          {copied ? <Check className="size-5" aria-hidden="true" /> : <ShareNetwork className="size-5" aria-hidden="true" />}
          {t(copied ? "copied" : "share")}
        </button>
      </div>
      <p className="text-base text-stone-700 dark:text-stone-200">{t("brought", { count: brought })}</p>
    </div>
  );
}
