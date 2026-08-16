"use client";

import {
  saveNotificationSettings,
  sendTestNotificationEmail,
} from "@/app/dashboard/settings/actions";
import {Bell, CircleNotch, Envelope, Plus, PaperPlane, Trash} from "@phosphor-icons/react"
import { useTranslations } from "next-intl";
import { useCallback, useState } from "react";

interface NotificationSettingsProps {
  initialEnabled: boolean;
  initialDaysBefore: number[];
  initialEmailRecipients: string[];
  initialThanhMinhEnabled?: boolean;
}

const DAYS_OPTIONS = [1, 3, 7] as const;

export default function NotificationSettings({
  initialEnabled,
  initialDaysBefore,
  initialEmailRecipients,
  initialThanhMinhEnabled = false,
}: NotificationSettingsProps) {
  const t = useTranslations("notifications");
  const [enabled, setEnabled] = useState(initialEnabled);
  const [daysBefore, setDaysBefore] = useState<number[]>(
    initialDaysBefore.length > 0 ? initialDaysBefore : [7],
  );
  const [emailRecipients, setEmailRecipients] = useState<string[]>(
    initialEmailRecipients,
  );
  const [thanhMinhEnabled, setThanhMinhEnabled] = useState(initialThanhMinhEnabled);
  const [newEmail, setNewEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const toggleDay = useCallback((day: number) => {
    setDaysBefore((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort((a, b) => a - b),
    );
  }, []);

  const addEmail = useCallback(() => {
    const trimmed = newEmail.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!trimmed || !emailRegex.test(trimmed) || /[\r\n]/.test(trimmed)) return;
    if (emailRecipients.includes(trimmed)) {
      setNewEmail("");
      return;
    }
    setEmailRecipients((prev) => [...prev, trimmed]);
    setNewEmail("");
  }, [newEmail, emailRecipients]);

  const removeEmail = useCallback((email: string) => {
    setEmailRecipients((prev) => prev.filter((e) => e !== email));
  }, []);

  const handleSave = useCallback(async () => {
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      await saveNotificationSettings(enabled, daysBefore, emailRecipients, thanhMinhEnabled);
      setSuccess(t("saveSuccess"));
      setTimeout(() => setSuccess(null), 3000);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("genericError"));
    } finally {
      setSaving(false);
    }
  }, [enabled, daysBefore, emailRecipients, thanhMinhEnabled, t]);

  const handleTestEmail = useCallback(async () => {
    if (emailRecipients.length === 0) {
      setError(t("recipientRequired"));
      return;
    }
    setTesting(true);
    setError(null);
    setSuccess(null);
    try {
      await sendTestNotificationEmail(emailRecipients);
      setSuccess(t("testSent", { recipients: emailRecipients.join(", ") }));
      setTimeout(() => setSuccess(null), 5000);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("sendError"));
    } finally {
      setTesting(false);
    }
  }, [emailRecipients, t]);

  return (
    <div className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm p-6 space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Bell weight="duotone" className="size-4 text-stone-500 dark:text-stone-400" />
            <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
              {t("emailTitle")}
            </h2>
          </div>
          <p className="text-sm text-stone-500 dark:text-stone-400 mt-0.5">
            {t("emailDescription")}
          </p>
        </div>

        <button
          onClick={() => setEnabled((v) => !v)}
          aria-label={t("emailToggleAria")}
          aria-pressed={enabled}
          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
            enabled ? "bg-amber-500" : "bg-stone-300"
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
        <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">
          {error}
        </p>
      )}
      {success && (
        <p className="text-sm text-green-700 bg-green-50 rounded-lg px-3 py-2">
          {success}
        </p>
      )}

      {enabled && (
        <>
          {/* Days Before */}
          <div className="space-y-2">
            <p className="text-sm font-medium text-stone-700 dark:text-stone-200">
              {t("reminderLeadTime")}
            </p>
            <div className="flex gap-2 flex-wrap">
              {DAYS_OPTIONS.map((day) => (
                <button
                  key={day}
                  onClick={() => toggleDay(day)}
                  className={`px-4 py-1.5 rounded-full text-sm font-medium border transition-colors ${
                    daysBefore.includes(day)
                      ? "bg-amber-500 border-amber-500 text-white"
                      : "bg-stone-50 border-stone-200 dark:border-stone-700 text-stone-600 hover:bg-stone-100"
                  }`}
                >
                  {t("days", { count: day })}
                </button>
              ))}
            </div>
            <p className="text-xs text-stone-400">
              {t("leadTimeHelp")}
            </p>
          </div>

          {/* Email Recipients */}
          <div className="space-y-3">
            <p className="text-sm font-medium text-stone-700 dark:text-stone-200">
              {t("recipientLabel")}
            </p>

            {emailRecipients.length > 0 && (
              <ul className="space-y-2">
                {emailRecipients.map((email) => (
                  <li
                    key={email}
                    className="flex items-center gap-2 px-3 py-2 bg-stone-50 rounded-xl border border-stone-200 dark:border-stone-700"
                  >
                    <Envelope weight="duotone" className="size-4 text-stone-400 shrink-0" />
                    <span className="min-w-0 flex-1 text-sm text-stone-700 dark:text-stone-200 font-mono truncate">
                      {email}
                    </span>
                    <button
                      onClick={() => removeEmail(email)}
                      className="shrink-0 p-1 rounded hover:bg-stone-200 transition-colors text-stone-400 hover:text-red-500"
                      title={t("deleteRecipient")}
                    >
                      <Trash weight="duotone" className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="flex gap-2">
              <input
                type="email"
                aria-label={t("recipientAria")}
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addEmail()}
                placeholder="example@email.com"
                className="flex-1 text-sm px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 focus:outline-none focus:ring-2 focus:ring-amber-400 focus:border-transparent placeholder:text-stone-400"
              />
              <button
                onClick={addEmail}
                disabled={!newEmail.trim()}
                className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-xl bg-stone-100 text-stone-600 border border-stone-200 dark:border-stone-700 hover:bg-stone-200 transition-colors disabled:opacity-40"
              >
                <Plus className="size-4" />
                {t("add")}
              </button>
            </div>
          </div>

          {/* Thanh Minh reminder */}
          <div className="flex items-center justify-between p-4 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50">
            <div>
              <p className="text-sm font-medium text-stone-700 dark:text-stone-200">{t("qingmingTitle")}</p>
              <p className="text-xs text-stone-400 mt-0.5">{t("qingmingDescription")}</p>
            </div>
            <button
              type="button"
              onClick={() => setThanhMinhEnabled((v) => !v)}
              aria-label={t("qingmingToggleAria")}
              aria-pressed={thanhMinhEnabled}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${thanhMinhEnabled ? "bg-amber-500" : "bg-stone-300"}`}
            >
              <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${thanhMinhEnabled ? "translate-x-6" : "translate-x-1"}`} />
            </button>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-xl bg-amber-500 text-white hover:bg-amber-600 transition-colors disabled:opacity-50"
            >
              {saving && <CircleNotch className="size-4 animate-spin" />}
              {t("saveSettings")}
            </button>

            <button
              onClick={handleTestEmail}
              disabled={testing || emailRecipients.length === 0}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-xl bg-stone-50 text-stone-600 border border-stone-200 dark:border-stone-700 hover:bg-stone-100 transition-colors disabled:opacity-50"
            >
              {testing ? (
                <CircleNotch className="size-4 animate-spin" />
              ) : (
                <PaperPlane weight="duotone" className="size-4" />
              )}
              {t("sendTestEmail")}
            </button>
          </div>

          {/* Cron info */}
          <div className="rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 p-4 space-y-2 text-xs text-stone-500 dark:text-stone-400">
            <p className="font-medium text-stone-600">{t("cronTitle")}</p>
            <p>
              {t("cronDescription")}
            </p>
            <code className="block bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg px-3 py-2 font-mono text-stone-700 dark:text-stone-200 break-all">
              GET /api/notifications/send?token=CRON_SECRET
            </code>
            <p>
              {t("vercelCronHelp")}{" "}
              <code className="bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded px-1">
                vercel.json
              </code>
              :
            </p>
            <code className="block bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg px-3 py-2 font-mono text-stone-700 dark:text-stone-200 whitespace-pre">
              {`{\n  "crons": [{\n    "path": "/api/notifications/send?token=CRON_SECRET",\n    "schedule": "0 7 * * *"\n  }]\n}`}
            </code>
          </div>
        </>
      )}

      {!enabled && (
        <p className="text-sm text-stone-400 italic">
          {t("disabledHelp")}
        </p>
      )}
    </div>
  );
}
