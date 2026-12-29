"use client";

import { saveResendKey } from "@/app/dashboard/settings/actions";
import {Check, LockKey, CircleNotch, Envelope, PaperPlane, X} from "@phosphor-icons/react"
import { useTranslations } from "next-intl";
import { useState } from "react";
import { customFetch } from "@/utils/api/fetch";
import { readableError } from "@/utils/readableError";

interface Props {
  /** Whether the key was entered here, and is not the one of the server */
  initialRemovable: boolean;
  /** The end of the saved key; the key itself stays on the server */
  initialHint: string | null;
}

export default function ResendEmailSettings({ initialHint, initialRemovable }: Props) {
  const t = useTranslations("admin");
  const [apiKey, setApiKey] = useState("");
  const [removable, setRemovable] = useState(initialRemovable);
  const [hint, setHint] = useState(initialHint);
  const [email, setEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [showKey, setShowKey] = useState(false);

  const showMsg = (type: "success" | "error", text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 4000);
  };

  const handleSave = async (key: string) => {
    setSaving(true);
    try {
      setHint(await saveResendKey(key));
      setRemovable(!!key.trim());
      setApiKey("");
      showMsg("success", t(key ? "resend.saveSuccess" : "resend.keyRemoved"));
    } catch (err) {
      showMsg("error", readableError(err, t("resend.saveError")));
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    if (!(apiKey.trim() || hint) || !email.trim()) {
      showMsg("error", t("resend.missingFields"));
      return;
    }
    setTesting(true);
    try {
      const res = await customFetch("/api/email/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey: apiKey.trim() || undefined, to: email.trim() }),
      });
      const data = await res.json() as { ok?: boolean; error?: string };
      if (data.ok) {
        showMsg("success", t("resend.testSuccess", { email }));
      } else {
        showMsg("error", data.error ?? t("resend.sendFailed"));
      }
    } catch (err) {
      showMsg("error", readableError(err, t("resend.connectionError")));
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-stone-100 flex items-center gap-3 dark:border-stone-700">
        <div className="p-2 bg-teal-50 rounded-xl text-teal-600 dark:bg-teal-900/30 dark:text-teal-400">
          <Envelope weight="duotone" className="size-4" />
        </div>
        <div>
          <h3 className="font-semibold text-stone-800 dark:text-stone-100 text-sm">{t("resend.title")}</h3>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
            {t("resend.description")}
          </p>
        </div>
      </div>

      <div className="p-5 space-y-4">
        {/* API Key */}
        <div>
          <label className="block text-xs font-semibold text-stone-600 mb-1.5 flex items-center gap-1.5 dark:text-stone-300">
            <LockKey weight="duotone" className="size-3.5" />
            {t("resend.apiKey")}
          </label>
          <div className="relative">
            <input
              type={showKey ? "text" : "password"}
              placeholder="re_xxxxxxxxxxxxxxxxxxxxxxxxxx"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 text-sm focus:outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-500/20 pr-20 dark:bg-stone-800/60"
            />
            <button
              type="button"
              onClick={() => setShowKey((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-stone-500 dark:text-stone-400 hover:text-stone-600 dark:hover:text-stone-300"
            >
              {t(showKey ? "resend.hideKey" : "resend.showKey")}
            </button>
          </div>
          {hint && <p className="text-xs text-stone-600 dark:text-stone-300 mt-1">{t("resend.savedKey", { hint })}</p>}
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
            {t("resend.getKeyAt")} {" "}
            <a href="https://resend.com/api-keys" target="_blank" rel="noopener noreferrer" className="text-amber-600 hover:underline dark:text-amber-400">
              resend.com/api-keys
            </a>
            {t("resend.freeTier")}
          </p>
        </div>

        {/* Notification email */}
        <div>
          <label className="block text-xs font-semibold text-stone-600 mb-1.5 flex items-center gap-1.5 dark:text-stone-300">
            <Envelope weight="duotone" className="size-3.5" />
            {t("resend.notificationEmail")}
          </label>
          <input
            type="email"
            placeholder="admin@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 text-sm focus:outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-500/20 dark:bg-stone-800/60"
          />
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
            {t("resend.notificationEmailHelp")}
          </p>
        </div>

        {/* Status message */}
        {message && (
          <div className={`flex items-center gap-2 p-3 rounded-xl text-sm ${
            message.type === "success"
              ? "bg-emerald-50 text-emerald-700 border border-emerald-100 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800"
              : "bg-rose-50 text-rose-700 border border-rose-100 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800"
          }`}>
            {message.type === "success" ? <Check className="size-4 shrink-0" /> : <X className="size-4 shrink-0" />}
            {message.text}
          </div>
        )}

        {/* Buttons */}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            onClick={() => handleSave(apiKey)}
            disabled={saving || !apiKey.trim()}
            className="flex items-center gap-2 px-4 py-2 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white rounded-xl text-sm font-medium transition-colors"
          >
            {saving ? <CircleNotch className="size-4 animate-spin" /> : <Check className="size-4" />}
            {t("resend.saveSettings")}
          </button>
          <button
            onClick={handleTest}
            disabled={testing || !(apiKey || hint) || !email}
            className="flex items-center gap-2 px-4 py-2 border border-stone-200 dark:border-stone-700 hover:border-stone-300 disabled:opacity-40 text-stone-700 dark:text-stone-200 rounded-xl text-sm font-medium transition-colors dark:hover:border-stone-600"
          >
            {testing ? <CircleNotch className="size-4 animate-spin" /> : <PaperPlane weight="duotone" className="size-4" />}
            {t("resend.sendTest")}
          </button>
          {removable && (
            <button
              type="button"
              onClick={() => confirm(t("resend.confirmRemove")) && handleSave("")}
              disabled={saving}
              className="px-3 py-2 text-sm font-medium text-rose-700 hover:underline disabled:opacity-50 dark:text-rose-300"
            >
              {t("resend.removeKey")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
