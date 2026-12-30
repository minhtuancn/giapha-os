"use client";

import { useTranslations } from "next-intl";
import { type FormEvent, useState } from "react";
import { apiClient } from "@/utils/api/client";
import { getRefreshToken, getRememberMe, setTokens } from "@/utils/auth/jwt";

const strong = (value: string) => value.length >= 8 && /[A-Z]/.test(value) && /[0-9]/.test(value) && /[^A-Za-z0-9]/.test(value);

/** Changes one's own password; an account from Google or Facebook chooses its first one here. */
export default function PasswordForm({ hasPassword: initial }: { hasPassword: boolean }) {
  const t = useTranslations("account");
  const [hasPassword, setHasPassword] = useState(initial);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!strong(next)) return setResult({ ok: false, text: t("passwordRules") });
    if (next !== again) return setResult({ ok: false, text: t("passwordMismatch") });
    setBusy(true);
    setResult(null);
    const refresh = getRefreshToken();
    const { data, error } = await apiClient.post<{ access_token?: string }>("/api/v1/auth/reset-password", { current_password: current, new_password: next, refresh_token: refresh });
    setBusy(false);
    if (error || !data?.access_token) {
      return setResult({ ok: false, text: t(error?.code === "WRONG_PASSWORD" ? "wrongPassword" : error?.code === "RATE_LIMITED" ? "tooManyTries" : "failed") });
    }
    if (refresh) setTokens(data.access_token, refresh, getRememberMe());
    setHasPassword(true);
    setCurrent("");
    setNext("");
    setAgain("");
    setResult({ ok: true, text: t("passwordChanged") });
  };
  const field = (id: string, label: string, value: string, change: (value: string) => void, complete: string) => (
    <label htmlFor={id} className="block">
      <span className="mb-1 block text-base font-semibold text-stone-800 dark:text-stone-100">{label}</span>
      <input id={id} type={shown ? "text" : "password"} value={value} onChange={(event) => change(event.target.value)} autoComplete={complete} required className="input-base min-h-11 w-full text-base" />
    </label>
  );
  return (
    <form onSubmit={save} className="space-y-4">
      {hasPassword ? field("password-current", t("currentPassword"), current, setCurrent, "current-password") : <p className="text-base text-stone-700 dark:text-stone-200">{t("noPassword")}</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        {field("password-new", t("newPassword"), next, setNext, "new-password")}
        {field("password-again", t("newPasswordAgain"), again, setAgain, "new-password")}
      </div>
      <p className="text-sm text-stone-600 dark:text-stone-300">{t("passwordRules")}</p>
      <label className="flex min-h-11 items-center gap-3 text-base text-stone-800 dark:text-stone-100">
        <input type="checkbox" checked={shown} onChange={(event) => setShown(event.target.checked)} className="size-5 accent-teal-600" />
        {t("showPassword")}
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={busy} className="btn-primary min-h-11 disabled:opacity-60">
          {t("changePassword")}
        </button>
        {result && (
          <p role={result.ok ? "status" : "alert"} className={`text-base ${result.ok ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300"}`}>
            {result.text}
          </p>
        )}
      </div>
    </form>
  );
}
