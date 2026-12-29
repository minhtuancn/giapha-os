"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { redeemInvitationToken } from "@/app/dashboard/settings/invitations/actions";
import { CircleNotch, SignIn, Confetti } from "@phosphor-icons/react"
import { selectFamily } from "@/utils/family/selection";
import { useTranslations } from "next-intl";
import { readableError } from "@/utils/readableError";

interface Props {
  token: string;
  invitedRole: string;
}

export default function JoinForm({ token, invitedRole }: Props) {
  const t = useTranslations("join");
  const router = useRouter();
  const [step, setStep] = useState<"info" | "success">("info");
  const [fullName, setFullName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const joined = await redeemInvitationToken(token, { full_name: fullName, phone_number: phoneNumber });
      selectFamily(joined.family_id);
      setStep("success");
      setTimeout(() => router.push("/dashboard"), 2000);
    } catch (err) {
      setError(readableError(err, t("unknownError")));
    } finally {
      setSaving(false);
    }
  };

  if (step === "success") {
    return (
      <div className="bg-white dark:bg-stone-800 rounded-2xl border border-emerald-200 shadow-sm p-8 text-center dark:border-emerald-800">
        <Confetti weight="duotone" className="mx-auto mb-4 size-12 text-emerald-600 dark:text-emerald-400" />
        <h2 className="text-xl font-bold text-stone-800 mb-2 dark:text-stone-100">{t("welcomeTitle")}</h2>
        <p className="text-stone-500 dark:text-stone-400 text-sm">
          {t("activatedDescription")}
        </p>
        <div className="mt-4 flex justify-center">
          <CircleNotch className="size-5 animate-spin text-amber-500" />
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm p-6 sm:p-8 space-y-6">
      <div className="text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-xs font-semibold mb-3 dark:bg-amber-900/30 dark:border-amber-800 dark:text-amber-300">
          {t("invitation")} · {invitedRole === "editor" ? t("editor") : t("member")}
        </div>
        <h2 className="text-xl font-bold text-stone-800 dark:text-stone-100">{t("completeTitle")}</h2>
        <p className="text-stone-500 dark:text-stone-400 text-sm mt-1">
          {t("completeDescription")}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-semibold text-stone-700 mb-1 dark:text-stone-200">
            {t("fullName")}
          </label>
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 text-sm focus:outline-none focus:ring-2 focus:ring-teal-300"
            placeholder={t("fullNamePlaceholder")}
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-stone-700 mb-1 dark:text-stone-200">
            {t("phone")} *
          </label>
          <input
            type="tel"
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 text-sm focus:outline-none focus:ring-2 focus:ring-teal-300"
            placeholder="0912 345 678"
            required
          />
        </div>

        {error && (
          <div className="bg-rose-50 border border-rose-200 rounded-xl px-4 py-3 text-sm text-rose-700 dark:bg-rose-900/30 dark:border-rose-800 dark:text-rose-300">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={saving || !phoneNumber}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-sm transition-colors disabled:opacity-60"
        >
          {saving ? (
            <CircleNotch className="size-4 animate-spin" />
          ) : (
            <SignIn weight="duotone" className="size-4" />
          )}
          {saving ? t("activating") : t("activate")}
        </button>
      </form>
    </div>
  );
}
