"use client";

import { useState } from "react";
import {ArrowSquareOut, Copy, CheckCircle, CircleNotch, Eye, EyeSlash} from "@phosphor-icons/react"
import { useTranslations } from "next-intl";
import { customFetch } from "@/utils/api/fetch";

interface ZaloBotConfig {
  id?: string;
  bot_token?: string | null; // Zalo OA access token
  zalo_oa_id?: string | null;
  chat_id?: string | null;
  is_active?: boolean;
  ai_enabled?: boolean;
}

interface ZaloBotSettingsProps {
  branchId: string;
  branchName: string;
  initialBot: ZaloBotConfig | null;
}

export default function ZaloBotSettings({ branchId, branchName, initialBot }: ZaloBotSettingsProps) {
  const t = useTranslations("admin");
  const [accessToken, setAccessToken] = useState(initialBot?.bot_token ?? "");
  const [oaId, setOaId] = useState(initialBot?.zalo_oa_id ?? "");
  const [chatId, setChatId] = useState(initialBot?.chat_id ?? "");
  const [showToken, setShowToken] = useState(false);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  const webhookUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/zalo/webhook`
      : "/api/zalo/webhook";

  async function handleSave() {
    setLoading(true);
    setError("");
    setSuccess("");
    try {
      const res = await customFetch("/api/bots/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId,
          botToken: accessToken,
          chatId,
          platform: "zalo",
          zaloOaId: oaId,
          action: "register",
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || json.error) {
        setError(json.error ?? t("zalo.errors.unknown"));
      } else {
        setSuccess(t("zalo.success.saved"));
      }
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }

  async function copyWebhook() {
    await navigator.clipboard.writeText(webhookUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 p-5 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          {/* Zalo logo placeholder */}
          <div className="size-8 rounded-lg bg-blue-500 flex items-center justify-center text-white text-xs font-bold">
            Z
          </div>
          <div>
            <h2 className="font-semibold text-stone-800 dark:text-stone-100">{t("zalo.title")}</h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">{branchName}</p>
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-sm font-medium text-stone-700 dark:text-stone-200 mb-1">{t("zalo.oaId.label")}</label>
            <input
              type="text"
              value={oaId}
              onChange={(e) => setOaId(e.target.value)}
              placeholder={t("zalo.oaId.placeholder")}
              className="w-full rounded-lg border border-stone-200 dark:border-stone-700 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-300"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-stone-700 dark:text-stone-200 mb-1">
              {t("zalo.accessToken.label")}
            </label>
            <div className="relative">
              <input
                type={showToken ? "text" : "password"}
                value={accessToken}
                onChange={(e) => setAccessToken(e.target.value)}
                placeholder={t("zalo.accessToken.placeholder")}
                className="w-full rounded-lg border border-stone-200 dark:border-stone-700 px-3 py-2 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-teal-300"
              />
              <button
                type="button"
                onClick={() => setShowToken((v) => !v)}
                aria-label={showToken ? t("zalo.accessToken.hide") : t("zalo.accessToken.show")}
                className="absolute right-2 top-2 text-stone-500 dark:text-stone-400 hover:text-stone-600 dark:hover:text-stone-300"
              >
                {showToken ? <EyeSlash weight="duotone" className="size-4" /> : <Eye weight="duotone" className="size-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-stone-700 dark:text-stone-200 mb-1">
              {t("zalo.chatId.label")}
            </label>
            <input
              type="text"
              value={chatId}
              onChange={(e) => setChatId(e.target.value)}
              placeholder={t("zalo.chatId.placeholder")}
              className="w-full rounded-lg border border-stone-200 dark:border-stone-700 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-300"
            />
          </div>

          {/* Webhook URL */}
          <div>
            <label className="block text-sm font-medium text-stone-700 dark:text-stone-200 mb-1">
              {t("zalo.webhookUrl")}
            </label>
            <div className="flex items-center gap-2">
              <code className="flex-1 truncate rounded-lg bg-stone-50 border border-stone-200 dark:border-stone-700 px-3 py-2 text-xs text-stone-700 dark:text-stone-200 dark:bg-stone-800/60">
                {webhookUrl}
              </code>
              <button
                onClick={copyWebhook}
                className="shrink-0 flex items-center gap-1 px-2.5 py-2 rounded-lg border border-stone-200 dark:border-stone-700 text-xs hover:border-teal-300 hover:text-teal-700 transition-colors dark:hover:border-teal-800 dark:hover:text-teal-300"
              >
                {copied ? (
                  <CheckCircle weight="duotone" className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Copy className="size-3.5" />
                )}
                {copied ? t("zalo.actions.copied") : t("zalo.actions.copy")}
              </button>
            </div>
            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
              {t("zalo.webhookHelp")}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 pt-1">
          <button
            onClick={handleSave}
            disabled={loading || !accessToken}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-600 text-white text-sm font-medium hover:bg-teal-700 disabled:opacity-50 transition-colors"
          >
            {loading ? <CircleNotch className="size-3.5 animate-spin" /> : null}
            {t("zalo.actions.save")}
          </button>
          <a
            href="https://developers.zalo.me/docs/api/official-account-api"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 text-sm text-stone-500 dark:text-stone-400 hover:text-teal-600 transition-colors dark:hover:text-teal-400"
          >
            <ArrowSquareOut weight="duotone" className="size-3.5" />
            {t("zalo.developerPortal")}
          </a>
        </div>

        {success && (
          <p className="text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 dark:text-emerald-300 dark:bg-emerald-900/30 dark:border-emerald-800">
            {success}
          </p>
        )}
        {error && (
          <p className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2 dark:text-rose-300 dark:bg-rose-900/30 dark:border-rose-800">
            {error}
          </p>
        )}
      </div>

      <div className="rounded-xl border border-teal-100 bg-teal-50 p-4 text-sm text-teal-800 space-y-1 dark:border-teal-800 dark:bg-teal-900/30 dark:text-teal-300">
        <p className="font-medium">{t("zalo.notes.title")}</p>
        <ul className="list-disc list-inside space-y-0.5 text-teal-700 text-xs dark:text-teal-300">
          <li>{t("zalo.notes.followOnly")}</li>
          <li>{t("zalo.notes.tokenRefresh")}</li>
          <li>
            {t("zalo.notes.registerAt")} {" "}
            <a
              href="https://oa.zalo.me"
              target="_blank"
              rel="noopener noreferrer"
              className="underline"
            >
              oa.zalo.me
            </a>
          </li>
          <li>{t("zalo.notes.appId")}</li>
        </ul>
      </div>
    </div>
  );
}
