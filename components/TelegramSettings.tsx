"use client";

import {
  saveTelegramSettings,
  saveZaloSettings,
  saveNotifyTriggers,
  testTelegramConnection,
  testZaloConnection,
} from "@/app/dashboard/settings/telegram/actions";
import {Bell, CheckCircle, PaperPlane, XCircle} from "@phosphor-icons/react"
import { useTranslations } from "next-intl";
import { useState } from "react";

interface Props {
  initialTelegram: {
    enabled: boolean;
    botToken: string;
    chatId: string;
    phone: string;
  };
  initialZalo: {
    enabled: boolean;
    webhookUrl: string;
  };
  initialTriggers: {
    onMemberAdded: boolean;
    onFamilyEvent: boolean;
    onBirthday: boolean;
  };
}

export default function TelegramSettings({
  initialTelegram,
  initialZalo,
  initialTriggers,
}: Props) {
  const t = useTranslations("admin");
  const [tgEnabled, setTgEnabled] = useState(initialTelegram.enabled);
  const [tgToken, setTgToken] = useState(initialTelegram.botToken);
  const [tgChatId, setTgChatId] = useState(initialTelegram.chatId);
  const [tgPhone, setTgPhone] = useState(initialTelegram.phone);

  const [zaloEnabled, setZaloEnabled] = useState(initialZalo.enabled);
  const [zaloUrl, setZaloUrl] = useState(initialZalo.webhookUrl);

  const [triggers, setTriggers] = useState(initialTriggers);

  const [savingTg, setSavingTg] = useState(false);
  const [savingZalo, setSavingZalo] = useState(false);
  const [savingTriggers, setSavingTriggers] = useState(false);
  const [testingTg, setTestingTg] = useState(false);
  const [testingZalo, setTestingZalo] = useState(false);

  const [tgStatus, setTgStatus] = useState<"idle" | "ok" | "error">("idle");
  const [tgError, setTgError] = useState("");
  const [zaloStatus, setZaloStatus] = useState<"idle" | "ok" | "error">("idle");
  const [zaloError, setZaloError] = useState("");
  const [triggersStatus, setTriggersStatus] = useState<"idle" | "ok">("idle");

  async function handleSaveTelegram() {
    setSavingTg(true);
    setTgStatus("idle");
    try {
      await saveTelegramSettings({
        enabled: tgEnabled,
        botToken: tgToken,
        chatId: tgChatId,
        phone: tgPhone,
      });
      setTgStatus("ok");
    } catch (e) {
      setTgStatus("error");
      setTgError(e instanceof Error ? e.message : t("telegram.saveError"));
    } finally {
      setSavingTg(false);
    }
  }

  async function handleTestTelegram() {
    setTestingTg(true);
    setTgStatus("idle");
    try {
      const result = await testTelegramConnection(tgToken, tgChatId);
      if (result.ok) {
        setTgStatus("ok");
      } else {
        setTgStatus("error");
        setTgError(result.error ?? t("telegram.connectionError"));
      }
    } finally {
      setTestingTg(false);
    }
  }

  async function handleSaveZalo() {
    setSavingZalo(true);
    setZaloStatus("idle");
    try {
      await saveZaloSettings({ enabled: zaloEnabled, webhookUrl: zaloUrl });
      setZaloStatus("ok");
    } catch (e) {
      setZaloStatus("error");
      setZaloError(e instanceof Error ? e.message : t("telegram.saveError"));
    } finally {
      setSavingZalo(false);
    }
  }

  async function handleTestZalo() {
    setTestingZalo(true);
    setZaloStatus("idle");
    try {
      const result = await testZaloConnection(zaloUrl);
      if (result.ok) {
        setZaloStatus("ok");
      } else {
        setZaloStatus("error");
        setZaloError(result.error ?? t("telegram.zaloConnectionError"));
      }
    } finally {
      setTestingZalo(false);
    }
  }

  async function handleSaveTriggers() {
    setSavingTriggers(true);
    try {
      await saveNotifyTriggers(triggers);
      setTriggersStatus("ok");
      setTimeout(() => setTriggersStatus("idle"), 3000);
    } finally {
      setSavingTriggers(false);
    }
  }

  const inputClass =
    "w-full px-3 py-2 text-sm border border-stone-200 dark:border-stone-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-400 bg-white dark:bg-stone-800";

  return (
    <div className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm overflow-hidden">
      <div className="flex items-center gap-3 px-6 py-4 border-b border-stone-100 dark:border-stone-700">
        <div className="p-2 rounded-xl bg-teal-50 border border-teal-100 text-teal-600 dark:bg-teal-900/30 dark:border-teal-800 dark:text-teal-400">
          <Bell weight="duotone" className="size-5" />
        </div>
        <div>
          <h2 className="font-semibold text-stone-800 dark:text-stone-100">
            {t("telegram.title")}
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
            {t("telegram.description")}
          </p>
        </div>
      </div>

      <div className="p-6 space-y-8">
        {/* ── Telegram ── */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-medium text-stone-700 dark:text-stone-200 flex items-center gap-2">
              <span>🤖</span> {t("telegram.botTitle")}
            </h3>
            <label className="flex items-center gap-2 cursor-pointer">
              <span className="text-sm text-stone-500 dark:text-stone-400">
                {t(tgEnabled ? "telegram.enabled" : "telegram.disabled")}
              </span>
              <button
                type="button"
                onClick={() => setTgEnabled((v) => !v)}
                aria-label={t("telegram.botTitle")}
                aria-pressed={tgEnabled}
                className={`relative inline-flex h-5 w-9 rounded-full transition-colors ${
                  tgEnabled ? "bg-teal-500" : "bg-stone-300"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform mt-0.5 ${
                    tgEnabled ? "translate-x-4.5" : "translate-x-0.5"
                  }`}
                />
              </button>
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1 dark:text-stone-300">
                {t("telegram.botToken")}
              </label>
              <input
                type="password"
                value={tgToken}
                onChange={(e) => setTgToken(e.target.value)}
                placeholder="1234567890:AAF..."
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1 dark:text-stone-300">
                {t("telegram.chatId")}
              </label>
              <input
                type="text"
                value={tgChatId}
                onChange={(e) => setTgChatId(e.target.value)}
                placeholder="-1001234567890"
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-stone-600 mb-1 dark:text-stone-300">
                {t("telegram.phone")}
              </label>
              <input
                type="tel"
                value={tgPhone}
                onChange={(e) => setTgPhone(e.target.value)}
                placeholder="+84901234567"
                className={inputClass}
              />
            </div>
          </div>

          <p className="text-xs text-stone-500 dark:text-stone-400">
            {t("telegram.setupHelpPrefix")} <strong>@BotFather</strong> {t("telegram.setupHelpMiddle")}
            {t("telegram.setupHelpSuffix")} {" "}
            <code className="bg-stone-100 px-1 rounded dark:bg-stone-700">
              getUpdates
            </code>
            .
          </p>

          {tgStatus === "ok" && (
            <p className="flex items-center gap-1.5 text-sm text-emerald-600 dark:text-emerald-400">
              <CheckCircle weight="duotone" className="size-4" /> {t("common.success")}
            </p>
          )}
          {tgStatus === "error" && (
            <p className="flex items-center gap-1.5 text-sm text-rose-600 dark:text-rose-400">
              <XCircle weight="duotone" className="size-4" /> {tgError}
            </p>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleSaveTelegram}
              disabled={savingTg}
              className="px-4 py-1.5 text-sm bg-teal-600 text-white rounded-lg hover:bg-teal-700 disabled:opacity-50 transition-colors"
            >
              {t(savingTg ? "common.saving" : "common.saveSettings")}
            </button>
            <button
              type="button"
              onClick={handleTestTelegram}
              disabled={testingTg || !tgToken || !tgChatId}
              className="flex items-center gap-1.5 px-4 py-1.5 text-sm border border-teal-300 text-teal-600 rounded-lg hover:bg-teal-50 disabled:opacity-40 transition-colors dark:border-teal-800 dark:text-teal-400 dark:hover:bg-teal-900/30"
            >
              <PaperPlane weight="duotone" className="size-3.5" />
              {t(testingTg ? "telegram.sending" : "telegram.sendTest")}
            </button>
          </div>
        </section>

        <hr className="border-stone-100 dark:border-stone-700" />

        {/* ── Zalo ── */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-medium text-stone-700 dark:text-stone-200 flex items-center gap-2">
              <span>💬</span> {t("telegram.zaloTitle")}
            </h3>
            <label className="flex items-center gap-2 cursor-pointer">
              <span className="text-sm text-stone-500 dark:text-stone-400">
                {t(zaloEnabled ? "telegram.enabled" : "telegram.disabled")}
              </span>
              <button
                type="button"
                onClick={() => setZaloEnabled((v) => !v)}
                aria-label={t("telegram.zaloTitle")}
                aria-pressed={zaloEnabled}
                className={`relative inline-flex h-5 w-9 rounded-full transition-colors ${
                  zaloEnabled ? "bg-emerald-500" : "bg-stone-300"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform mt-0.5 ${
                    zaloEnabled ? "translate-x-4.5" : "translate-x-0.5"
                  }`}
                />
              </button>
            </label>
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-600 mb-1 dark:text-stone-300">
              {t("telegram.webhookUrl")}
            </label>
            <input
              type="url"
              value={zaloUrl}
              onChange={(e) => setZaloUrl(e.target.value)}
              placeholder="https://..."
              className={inputClass}
            />
          </div>

          <p className="text-xs text-stone-500 dark:text-stone-400">
            {t("telegram.zaloHelpPrefix")} <strong>n8n</strong> / <strong>Make</strong> {t("telegram.zaloHelpSuffix")}
          </p>

          {zaloStatus === "ok" && (
            <p className="flex items-center gap-1.5 text-sm text-emerald-600 dark:text-emerald-400">
              <CheckCircle weight="duotone" className="size-4" /> {t("common.success")}
            </p>
          )}
          {zaloStatus === "error" && (
            <p className="flex items-center gap-1.5 text-sm text-rose-600 dark:text-rose-400">
              <XCircle weight="duotone" className="size-4" /> {zaloError}
            </p>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleSaveZalo}
              disabled={savingZalo}
              className="px-4 py-1.5 text-sm bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50 transition-colors"
            >
              {t(savingZalo ? "common.saving" : "common.saveSettings")}
            </button>
            <button
              type="button"
              onClick={handleTestZalo}
              disabled={testingZalo || !zaloUrl}
              className="flex items-center gap-1.5 px-4 py-1.5 text-sm border border-emerald-300 text-emerald-600 rounded-lg hover:bg-emerald-50 disabled:opacity-40 transition-colors dark:border-emerald-800 dark:text-emerald-400 dark:hover:bg-emerald-900/30"
            >
              <PaperPlane weight="duotone" className="size-3.5" />
              {t(testingZalo ? "telegram.sending" : "telegram.sendTest")}
            </button>
          </div>
        </section>

        <hr className="border-stone-100 dark:border-stone-700" />

        {/* ── Triggers ── */}
        <section className="space-y-3">
          <h3 className="font-medium text-stone-700 dark:text-stone-200">{t("telegram.triggersTitle")}</h3>
          {(
            [
              {
                key: "onMemberAdded" as const,
                labelKey: "telegram.triggers.memberAdded.label",
                descriptionKey: "telegram.triggers.memberAdded.description",
              },
              {
                key: "onFamilyEvent" as const,
                labelKey: "telegram.triggers.familyEvent.label",
                descriptionKey: "telegram.triggers.familyEvent.description",
              },
              {
                key: "onBirthday" as const,
                labelKey: "telegram.triggers.birthday.label",
                descriptionKey: "telegram.triggers.birthday.description",
              },
            ] as const
          ).map((trigger) => (
            <label
              key={trigger.key}
              className="flex items-start gap-3 p-3 rounded-xl border border-stone-100 hover:border-teal-200 cursor-pointer transition-colors dark:border-stone-700 dark:hover:border-teal-800"
            >
              <input
                type="checkbox"
                checked={triggers[trigger.key]}
                onChange={(e) =>
                  setTriggers((prev) => ({ ...prev, [trigger.key]: e.target.checked }))
                }
                className="mt-0.5 accent-teal-600"
              />
              <div>
                <p className="text-sm font-medium text-stone-700 dark:text-stone-200">{t(trigger.labelKey)}</p>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">{t(trigger.descriptionKey)}</p>
              </div>
            </label>
          ))}

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleSaveTriggers}
              disabled={savingTriggers}
              className="px-4 py-1.5 text-sm bg-teal-600 text-white rounded-lg hover:bg-teal-700 disabled:opacity-50 transition-colors"
            >
              {t(savingTriggers ? "common.saving" : "telegram.saveConfiguration")}
            </button>
            {triggersStatus === "ok" && (
              <p className="flex items-center gap-1 text-sm text-emerald-600 dark:text-emerald-400">
                <CheckCircle weight="duotone" className="size-4" /> {t("common.saved")}
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
