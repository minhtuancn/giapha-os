"use client";

import {Check, ClipboardText} from "@phosphor-icons/react"
import { useState } from "react";
import { useTranslations } from "next-intl";

export default function CopyButton({ content }: { content: string }) {
  const t = useTranslations("setup");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy text: ", err);
      setError(
        t("copyUnavailable"),
      );
      setTimeout(() => setError(null), 3000);
    }
  };

  return (
    <div className="w-full">
      <button
        onClick={handleCopy}
        className={`w-full flex items-center justify-center gap-2 py-3 px-6 rounded-xl font-bold transition-all duration-300 shadow-sm ${
          copied
            ? "bg-teal-500 hover:bg-teal-600 text-white"
            : "bg-teal-600 hover:bg-teal-700 text-white hover:shadow-md"
        }`}
      >
        {copied ? (
          <>
            <Check className="size-5" />
            {t("copySuccess")}
          </>
        ) : (
          <>
            <ClipboardText weight="duotone" className="size-5" />
            {t("copySql")}
          </>
        )}
      </button>
      {error && (
        <div className="mt-2 text-sm text-rose-600 bg-rose-50 p-2 rounded-lg border border-rose-100 flex items-center gap-2 justify-center animate-in fade-in slide-in-from-top-1 dark:text-rose-400 dark:bg-rose-900/30 dark:border-rose-800">
          {error}
        </div>
      )}
    </div>
  );
}
