"use client";

import { useTranslations } from "next-intl";
import {Check, Copy, Eye, EyeSlash, ArrowSquareOut, Key, ArrowClockwise} from "@phosphor-icons/react"
import { useCallback, useRef, useState } from "react";
import { regenerateApiKey, toggleApiKey } from "./actions";
import { readableError } from "@/utils/readableError";

interface ApiKeySettingsProps {
  initialEnabled: boolean;
  initialApiKey: string | null;
}

export default function ApiKeySettings({
  initialEnabled,
  initialApiKey,
}: ApiKeySettingsProps) {
  const t = useTranslations("settings.apiKeyPanel");
  const [enabled, setEnabled] = useState(initialEnabled);
  const [apiKey, setApiKey] = useState(initialApiKey);
  const [revealed, setRevealed] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const copyTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const maskedKey = apiKey
    ? `${apiKey.slice(0, 12)}${"•".repeat(Math.max(0, apiKey.length - 16))}${apiKey.slice(-4)}`
    : null;

  const handleToggle = useCallback(async () => {
    setToggling(true);
    setError(null);
    try {
      const next = !enabled;
      const newKey = await toggleApiKey(next);
      setEnabled(next);
      if (newKey) setApiKey(newKey);
    } catch (e) {
      setError(readableError(e, t("error")));
    } finally {
      setToggling(false);
    }
  }, [enabled, t]);

  const handleRegenerate = useCallback(async () => {
    if (
      !confirm(
        t("confirmNew"),
      )
    )
      return;
    setRegenerating(true);
    setError(null);
    try {
      const newKey = await regenerateApiKey();
      setApiKey(newKey);
      setRevealed(true);
    } catch (e) {
      setError(readableError(e, t("error")));
    } finally {
      setRegenerating(false);
    }
  }, [t]);

  const handleCopy = useCallback(() => {
    if (!apiKey) return;
    navigator.clipboard.writeText(apiKey).then(() => {
      setCopied(true);
      if (copyTimeout.current) clearTimeout(copyTimeout.current);
      copyTimeout.current = setTimeout(() => setCopied(false), 2000);
    });
  }, [apiKey]);

  return (
    <div className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm p-6 space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Key weight="duotone" className="size-4 text-stone-500 dark:text-stone-400" />
            <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
              {t("title")}
            </h2>
          </div>
          <p className="text-sm text-stone-500 dark:text-stone-400 mt-0.5">
            {t("description")}
          </p>
        </div>

        <button
          onClick={handleToggle}
          disabled={toggling}
          aria-label="API Key"
          aria-pressed={enabled}
          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 disabled:opacity-50 ${
            enabled ? "bg-teal-600" : "bg-stone-300"
          }`}
        >
          <span
            className={`pointer-events-none inline-block size-5 rounded-full bg-white shadow ring-0 transition-transform duration-200 ${
              enabled ? "translate-x-5" : "translate-x-0"
            }`}
          />
        </button>
      </div>

      {error && (
        <p className="text-sm text-rose-600 bg-rose-50 rounded-lg px-3 py-2 dark:text-rose-400 dark:bg-rose-900/30">
          {error}
        </p>
      )}

      {enabled && apiKey && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 p-3 bg-stone-50 dark:bg-stone-900 rounded-xl border border-stone-200 dark:border-stone-700">
            <Key weight="duotone" className="size-4 text-stone-500 dark:text-stone-400 shrink-0" />
            <span className="flex-1 text-sm text-stone-700 dark:text-stone-200 font-mono truncate">
              {revealed ? apiKey : maskedKey}
            </span>
            <button
              onClick={() => setRevealed((v) => !v)}
              className="shrink-0 p-1 rounded hover:bg-stone-200 transition-colors dark:hover:bg-stone-600"
              title={revealed ? t("hide") : t("show")}
            >
              {revealed ? (
                <EyeSlash weight="duotone" className="size-4 text-stone-500 dark:text-stone-400" />
              ) : (
                <Eye weight="duotone" className="size-4 text-stone-500 dark:text-stone-400" />
              )}
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleCopy}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-xl bg-amber-50 text-amber-700 border border-amber-200 hover:bg-teal-100 transition-colors dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800 dark:hover:bg-teal-900/40"
            >
              {copied ? (
                <Check className="size-4" />
              ) : (
                <Copy className="size-4" />
              )}
              {copied ? t("copied") : t("copy")}
            </button>

            <button
              onClick={handleRegenerate}
              disabled={regenerating}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-xl bg-stone-50 dark:bg-stone-900 text-stone-600 border border-stone-200 dark:border-stone-700 hover:bg-stone-100 transition-colors disabled:opacity-50 dark:text-stone-300 dark:hover:bg-stone-700"
            >
              <ArrowClockwise
                className={`size-4 ${regenerating ? "animate-spin" : ""}`}
              />
              {t("newKey")}
            </button>

            <a
              href="/api/v1/docs"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-xl bg-stone-50 dark:bg-stone-900 text-stone-600 border border-stone-200 dark:border-stone-700 hover:bg-stone-100 transition-colors dark:text-stone-300 dark:hover:bg-stone-700"
            >
              <ArrowSquareOut weight="duotone" className="size-4" />
              {t("docs")}
            </a>
          </div>

          <div className="text-xs text-stone-500 dark:text-stone-400 space-y-1">
            <p>
              {t("useHeader")}{" "}
              <code className="bg-stone-100 px-1 py-0.5 rounded font-mono dark:bg-stone-700">
                Authorization: Bearer {revealed ? apiKey : "<api-key>"}
              </code>
            </p>
            <p>
              Base URL:{" "}
              <code className="bg-stone-100 px-1 py-0.5 rounded font-mono dark:bg-stone-700">
                /api/v1
              </code>
            </p>
          </div>
        </div>
      )}

      {enabled && !apiKey && (
        <p className="text-sm text-stone-500 dark:text-stone-400 italic">
          {t("creating")}
        </p>
      )}

      {!enabled && (
        <p className="text-sm text-stone-500 dark:text-stone-400 italic">
          {t("enableHint")}
        </p>
      )}
    </div>
  );
}
