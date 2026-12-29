"use client";

import { useState } from "react";
import {
  Robot,
  CheckCircle,
  XCircle,
  CircleNotch,
  Eye,
  EyeSlash,
  Info,
  ArrowSquareOut,
  WebhooksLogo,
  WifiSlash,
} from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { customFetch } from "@/utils/api/fetch";

interface BotConfig {
  id?: string;
  bot_token?: string | null;
  bot_username?: string | null;
  chat_id?: string | null;
  webhook_registered?: boolean;
  is_active?: boolean;
  ai_enabled?: boolean;
}

interface BotSettingsProps {
  branchId: string;
  branchName: string;
  initialBot: BotConfig | null;
}

export default function BotSettings({ branchId, branchName, initialBot }: BotSettingsProps) {
  const t = useTranslations("admin");
  const [botToken, setBotToken] = useState(initialBot?.bot_token ?? "");
  const [chatId, setChatId] = useState(initialBot?.chat_id ?? "");
  const [showToken, setShowToken] = useState(false);

  const [webhookRegistered, setWebhookRegistered] = useState(
    initialBot?.webhook_registered ?? false,
  );
  const [botUsername, setBotUsername] = useState(initialBot?.bot_username ?? "");
  const [webhookUrl, setWebhookUrl] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function callRegisterApi(action: "register" | "deregister") {
    setLoading(true);
    setError("");
    setSuccess("");
    try {
      const res = await customFetch("/api/bots/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ branchId, botToken, action }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        username?: string;
        webhookUrl?: string;
      };
      if (!res.ok || json.error) {
        setError(json.error ?? t("bot.errors.unknown"));
      } else {
        if (action === "register") {
          setWebhookRegistered(true);
          setBotUsername(json.username ?? "");
          setWebhookUrl(json.webhookUrl ?? "");
          setSuccess(t("bot.success.webhookRegistered", { username: json.username ?? "" }));
        } else {
          setWebhookRegistered(false);
          setBotUsername("");
          setWebhookUrl("");
          setSuccess(t("bot.success.webhookDeregistered"));
        }
      }
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Status badge */}
      <div className="flex items-center gap-2">
        {webhookRegistered ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 dark:bg-emerald-900/30 px-3 py-1 text-sm font-medium text-emerald-700 dark:text-emerald-300">
            <CheckCircle weight="duotone" className="size-4" />
            {t("bot.status.registered")}
            {botUsername && <span className="font-normal opacity-75">· @{botUsername}</span>}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-stone-100 dark:bg-stone-700 px-3 py-1 text-sm font-medium text-stone-600 dark:text-stone-300">
              <WifiSlash weight="duotone" className="size-4" />
            {t("bot.status.notRegistered")}
          </span>
        )}
      </div>

      {/* Config form */}
      <div className="rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 p-6 space-y-5 shadow-sm">
        <h2 className="font-semibold text-stone-800 dark:text-stone-100 flex items-center gap-2">
          <Robot weight="duotone" className="size-4 text-amber-600 dark:text-amber-400" />
          {t("bot.title", { branchName })}
        </h2>

        <div className="space-y-4">
          {/* Bot token */}
          <div>
            <label className="block text-sm font-medium text-stone-700 dark:text-stone-200 mb-1.5">
              {t("bot.token.label")}
              <span className="ml-1 text-rose-500">*</span>
            </label>
            <div className="relative">
              <input
                type={showToken ? "text" : "password"}
                value={botToken}
                onChange={(e) => setBotToken(e.target.value)}
                placeholder="110201543:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw"
                className="w-full rounded-lg border border-stone-300 dark:border-stone-600 px-3 py-2 pr-10 text-sm font-mono focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-200"
              />
              <button
                type="button"
                onClick={() => setShowToken((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-500 dark:text-stone-500 hover:text-stone-600 dark:hover:text-stone-300"
                aria-label={showToken ? t("bot.token.hide") : t("bot.token.show")}
              >
                {showToken ? <EyeSlash weight="duotone" className="size-4" /> : <Eye weight="duotone" className="size-4" />}
              </button>
            </div>
            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
              {t("bot.token.getFrom")} {" "}
              <a
                href="https://t.me/BotFather"
                target="_blank"
                rel="noopener noreferrer"
                className="text-amber-600 hover:underline inline-flex items-center gap-0.5 dark:text-amber-400"
              >
                @BotFather <ArrowSquareOut weight="duotone" className="size-3" />
              </a>
            </p>
          </div>

          {/* Chat ID */}
          <div>
            <label className="block text-sm font-medium text-stone-700 dark:text-stone-200 mb-1.5">
              {t("bot.chatId.label")}
            </label>
            <input
              type="text"
              value={chatId}
              onChange={(e) => setChatId(e.target.value)}
              placeholder="-1001234567890"
              className="w-full rounded-lg border border-stone-300 dark:border-stone-600 px-3 py-2 text-sm font-mono focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-200"
            />
            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
              {t("bot.chatId.description")} {" "}
              <code className="rounded bg-stone-100 dark:bg-stone-700 px-1">-100xxxxxxxxxx</code>
            </p>
          </div>
        </div>

        {/* Webhook URL (read-only, shown after registration) */}
        {webhookUrl && (
          <div>
            <label className="block text-sm font-medium text-stone-700 dark:text-stone-200 mb-1.5">
              <WebhooksLogo weight="duotone" className="inline size-3.5 mr-1" />
              {t("bot.webhookUrl")}
            </label>
            <input
              readOnly
              value={webhookUrl}
              className="w-full rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2 text-xs font-mono text-stone-600 dark:text-stone-300"
            />
          </div>
        )}

        {/* Feedback */}
        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-900/20 px-3 py-2.5 text-sm text-rose-700 dark:text-rose-300">
            <XCircle weight="duotone" className="size-4 mt-0.5 shrink-0" />
            {error}
          </div>
        )}
        {success && (
          <div className="flex items-start gap-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/20 px-3 py-2.5 text-sm text-emerald-700 dark:text-emerald-300">
            <CheckCircle weight="duotone" className="size-4 mt-0.5 shrink-0" />
            {success}
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-wrap gap-3 pt-1">
          <button
            onClick={() => callRegisterApi("register")}
            disabled={loading || !botToken}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-teal-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {loading ? (
              <CircleNotch className="size-4 animate-spin" />
            ) : (
              <WebhooksLogo weight="duotone" className="size-4" />
            )}
            {webhookRegistered ? t("bot.actions.updateWebhook") : t("bot.actions.registerWebhook")}
          </button>

          {webhookRegistered && (
            <button
              onClick={() => callRegisterApi("deregister")}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-800 px-4 py-2 text-sm font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
            <WifiSlash weight="duotone" className="size-4" />
              {t("bot.actions.deregisterWebhook")}
            </button>
          )}
        </div>
      </div>

      {/* Setup instructions */}
      <div className="rounded-xl border border-teal-100 dark:border-teal-800 bg-teal-50 dark:bg-teal-900/20 p-5 space-y-4">
        <h3 className="font-semibold text-teal-800 dark:text-teal-200 flex items-center gap-2 text-sm">
          <Info weight="duotone" className="size-4" />
          {t("bot.instructions.title")}
        </h3>

        <ol className="space-y-3 text-sm text-teal-900 dark:text-teal-100">
          <li className="flex gap-2.5">
            <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-teal-200 dark:bg-teal-800 text-xs font-bold text-teal-800 dark:text-teal-200">
              1
            </span>
            <span>
              {t("bot.instructions.step1.beforeLink")} {" "}
              <a
                href="https://t.me/BotFather"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium underline underline-offset-2 hover:text-teal-700 dark:hover:text-teal-300"
              >
                @BotFather
              </a>
              {" "}{t("bot.instructions.step1.afterLink")}
            </span>
          </li>

          <li className="flex gap-2.5">
            <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-teal-200 dark:bg-teal-800 text-xs font-bold text-teal-800 dark:text-teal-200">
              2
            </span>
            <span>
              {t("bot.instructions.step2")}
            </span>
          </li>

          <li className="flex gap-2.5">
            <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-teal-200 dark:bg-teal-800 text-xs font-bold text-teal-800 dark:text-teal-200">
              3
            </span>
            <span>
              {t("bot.instructions.step3.beforeFirstLink")} {" "}
              <a
                href="https://t.me/userinfobot"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium underline underline-offset-2 hover:text-teal-700 dark:hover:text-teal-300"
              >
                @userinfobot
              </a>{" "}
              {" "}{t("bot.instructions.step3.betweenLinks")} {" "}
              <a
                href="https://t.me/getidsbot"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium underline underline-offset-2 hover:text-teal-700 dark:hover:text-teal-300"
              >
                @getidsbot
              </a>
              {t("bot.instructions.step3.afterSecondLink")}
            </span>
          </li>

          <li className="flex gap-2.5">
            <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-teal-200 dark:bg-teal-800 text-xs font-bold text-teal-800 dark:text-teal-200">
              4
            </span>
            <span>
              {t("bot.instructions.step4")}
            </span>
          </li>
        </ol>

        <div className="rounded-lg border border-teal-200 dark:border-teal-700 bg-white dark:bg-stone-800 px-3 py-2.5 text-xs text-teal-700 dark:text-teal-300">
          {t("bot.instructions.securityNote")}
        </div>
      </div>

      {/* Commands reference */}
      <div className="rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 p-5 space-y-3 shadow-sm">
        <h3 className="font-semibold text-stone-800 dark:text-stone-100 text-sm">
          {t("bot.commands.title")}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
          {[
            { cmd: "/start, /help", desc: t("bot.commands.help") },
            { cmd: "/lichgio", desc: t("bot.commands.deathAnniversaries") },
            { cmd: "/sukien", desc: t("bot.commands.events") },
            { cmd: t("bot.commands.searchSyntax"), desc: t("bot.commands.search") },
          ].map(({ cmd, desc }) => (
            <div
              key={cmd}
              className="flex items-baseline gap-2 rounded-lg bg-stone-50 dark:bg-stone-800/50 px-3 py-2"
            >
              <code className="shrink-0 text-xs font-mono text-amber-700 dark:text-amber-400">{cmd}</code>
              <span className="text-stone-600 dark:text-stone-300 text-xs">— {desc}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
