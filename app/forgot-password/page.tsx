"use client";

import { useTranslations } from "next-intl";
import Footer from "@/components/Footer";
import { ArrowLeft, Envelope, ShieldCheck, WarningCircle, CheckCircle } from "@phosphor-icons/react";
import Link from "next/link";
import { FormEvent, useState } from "react";

export default function ForgotPasswordPage() {
  const t = useTranslations("auth");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/v1/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setError(data?.error || t("emailInvalidHint"));
        return;
      }
      setSubmitted(true);
    } catch {
      setError(t("forgotFailed"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#fafaf9] dark:bg-stone-900 select-none relative overflow-hidden">
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808008_1px,transparent_1px),linear-gradient(to_bottom,#80808008_1px,transparent_1px)] bg-size-[24px_24px] pointer-events-none" />
      <div className="flex-1 flex items-center justify-center px-4 py-12 relative z-10">
        <main className="max-w-md w-full bg-white/80 dark:bg-stone-800/80 backdrop-blur-xl p-8 sm:p-10 rounded-3xl shadow-xl border border-stone-200/80 dark:border-stone-700">
          <div className="text-center mb-8">
            <div className="inline-flex p-3.5 bg-white dark:bg-stone-700 rounded-2xl mb-5 shadow-sm ring-1 ring-stone-100 dark:ring-stone-600">
              <ShieldCheck weight="duotone" className="size-8 text-teal-600 dark:text-teal-400" />
            </div>
            <h1 className="text-3xl font-serif font-bold text-stone-900 dark:text-stone-100">{t("forgotTitle")}</h1>
            <p className="mt-3 text-sm text-stone-500 dark:text-stone-400">{t("forgotDescription")}</p>
          </div>

          {submitted ? (
            <div className="space-y-5">
              <div className="flex items-start gap-3 rounded-2xl bg-teal-50 dark:bg-teal-900/30 border border-teal-200 dark:border-teal-800 p-4 text-sm text-teal-800 dark:text-teal-200">
                <CheckCircle weight="duotone" className="size-5 shrink-0" />
                <p>{t("forgotSent")}</p>
              </div>
              <Link href="/login" className="block text-center text-sm font-semibold text-teal-600 hover:text-teal-700 dark:text-teal-400 dark:hover:text-teal-300">
                {t("backToLogin")}
              </Link>
            </div>
          ) : (
            <form className="space-y-5" onSubmit={handleSubmit} noValidate>
              <div>
                <label htmlFor="reset-email" className="block text-sm font-semibold text-stone-700 dark:text-stone-300 mb-2">Email</label>
                <div className="relative">
                  <Envelope weight="duotone" className="absolute left-3.5 top-1/2 -translate-y-1/2 size-5 text-stone-500 dark:text-stone-400" />
                  <input
                    id="reset-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    disabled={loading}
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    className="bg-white/60 dark:bg-stone-700 text-stone-900 dark:text-stone-100 block w-full rounded-xl border border-stone-200 dark:border-stone-600 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 pl-11 pr-4 py-3.5"
                    placeholder="name@example.com"
                  />
                </div>
              </div>
              {error && (
                <p className="flex items-center gap-2 text-sm text-rose-600 dark:text-rose-400" role="alert">
                  <WarningCircle weight="duotone" className="size-4 shrink-0" />
                  {error}
                </p>
              )}
              <button type="submit" disabled={loading} className="w-full rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold py-3.5 transition-colors disabled:opacity-60">
                {loading ? t("sending") : t("sendReset")}
              </button>
              <Link href="/login" className="flex items-center justify-center gap-2 text-sm font-semibold text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200">
                <ArrowLeft weight="bold" className="size-4" />
                {t("backToLogin")}
              </Link>
            </form>
          )}
        </main>
      </div>
      <Footer className="bg-transparent relative z-10 border-none" />
    </div>
  );
}
