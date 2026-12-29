"use client";

import { useLoad } from "@/hooks/useLoad";
import { useCallback, useState } from "react";
import {CreditCard, ArrowClockwise, CheckCircle, CircleNotch, Warning, Lightning} from "@phosphor-icons/react"
import { useLocale, useTranslations } from "next-intl";
import { customFetch } from "@/utils/api/fetch";

interface Subscription {
  id: string;
  plan: string;
  ai_requests_limit: number;
  ai_requests_used: number;
  reset_at: string | null;
  expires_at: string | null;
  is_active: boolean;
}

const PLAN_COLORS: Record<string, string> = {
  free: "bg-stone-100 text-stone-700 dark:bg-stone-700 dark:text-stone-200",
  basic: "bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300",
  pro: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
  enterprise: "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300",
};

const PLANS = [
  {
    id: "free",
    featureKeys: ["basicGenealogy", "upTo50Members", "telegramBotNoAi"],
  },
  {
    id: "basic",
    featureKeys: ["hundredAiRequests", "upTo200Members", "telegramBotAi", "anniversaryReminders"],
  },
  {
    id: "pro",
    featureKeys: ["thousandAiRequests", "unlimitedMembers", "multiBotAi", "automatedReminders", "dataExport"],
  },
  {
    id: "enterprise",
    featureKeys: ["unlimitedAiRequests", "unlimitedMembers", "allBotPlatforms", "customAiEndpoint", "prioritySupport"],
  },
] as const;

export default function SubscriptionManager() {
  const t = useTranslations("admin");
  const locale = useLocale();
  const [sub, setSub] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [resetting, setResetting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadSub = useCallback(async () => {
    setLoading(true);
    try {
      const res = await customFetch("/api/admin/subscriptions");
      const json = (await res.json()) as { subscription?: Subscription; error?: string };
      setSub(json.subscription ?? null);
    } catch {
      setError(t("subscription.loadError"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  async function handleResetQuota() {
    setResetting(true);
    setMessage("");
    setError("");
    try {
      const res = await customFetch("/api/admin/subscriptions", { method: "PUT" });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (json.ok) {
        setMessage(t("subscription.resetSuccess"));
        await loadSub();
      } else {
        setError(json.error ?? t("subscription.resetError"));
      }
    } catch {
      setError(t("subscription.connectionError"));
    } finally {
      setResetting(false);
    }
  }

  useLoad(loadSub);

  const usedPercent =
    sub && sub.ai_requests_limit > 0
      ? Math.min(100, Math.round((sub.ai_requests_used / sub.ai_requests_limit) * 100))
      : 0;

  return (
    <div className="space-y-6">
      {/* Current status */}
      <div className="rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CreditCard weight="duotone" className="size-5 text-teal-600 dark:text-teal-400" />
            <h2 className="font-semibold text-stone-800 dark:text-stone-100">{t("subscription.currentPlan")}</h2>
          </div>
          {sub && (
            <span
              className={`text-xs font-semibold px-2.5 py-1 rounded-full ${PLAN_COLORS[sub.plan] ?? PLAN_COLORS.free}`}
            >
              {t(`subscription.plans.${sub.plan}`)}
            </span>
          )}
        </div>

        {loading ? (
          <div className="flex items-center gap-2 text-stone-500 dark:text-stone-400 text-sm">
            <CircleNotch className="size-4 animate-spin" />
            <span>{t("common.loading")}</span>
          </div>
        ) : sub ? (
          <div className="space-y-3">
            {sub.ai_requests_limit === -1 ? (
              <div className="flex items-center gap-2 text-sm text-purple-700 dark:text-purple-300">
                <Lightning weight="duotone" className="size-4" />
                <span>{t("subscription.unlimitedAiRequests")}</span>
              </div>
            ) : (
              <div className="space-y-1.5">
                <div className="flex justify-between text-sm text-stone-600 dark:text-stone-300">
                  <span>{t("subscription.aiRequestsThisMonth")}</span>
                  <span className="font-medium">
                    {sub.ai_requests_used} / {sub.ai_requests_limit}
                  </span>
                </div>
                <div className="h-2 bg-stone-100 rounded-full overflow-hidden dark:bg-stone-700">
                  <div
                    className={`h-full rounded-full transition-all ${usedPercent >= 90 ? "bg-red-500" : usedPercent >= 70 ? "bg-amber-500" : "bg-teal-500"}`}
                    style={{ width: `${usedPercent}%` }}
                  />
                </div>
                {sub.reset_at && (
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {t("subscription.resetAt")}{" "}
                    {new Date(sub.reset_at).toLocaleDateString(locale, {
                      day: "2-digit",
                      month: "2-digit",
                      year: "numeric",
                    })}
                  </p>
                )}
              </div>
            )}

            {sub.expires_at && (
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {t("subscription.expiresAt")}{" "}
                {new Date(sub.expires_at).toLocaleDateString(locale, {
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                })}
              </p>
            )}

            <button
              onClick={handleResetQuota}
              disabled={resetting}
              className="flex items-center gap-2 text-sm px-3 py-1.5 rounded-lg border border-stone-200 dark:border-stone-700 hover:border-teal-300 hover:text-teal-700 transition-colors disabled:opacity-50 dark:hover:border-teal-800 dark:hover:text-teal-300"
            >
              {resetting ? (
                <CircleNotch className="size-3.5 animate-spin" />
              ) : (
                <ArrowClockwise className="size-3.5" />
              )}
              {t("subscription.resetQuota")}
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-sm text-stone-500 dark:text-stone-400">
            <Warning weight="duotone" className="size-4 text-amber-500" />
            <span>{t("subscription.noSubscription")}</span>
          </div>
        )}

        {message && (
          <p className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2 dark:text-green-300 dark:bg-green-900/30 dark:border-green-800">
            {message}
          </p>
        )}
        {error && (
          <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2 dark:text-red-300 dark:bg-red-900/30 dark:border-red-800">
            {error}
          </p>
        )}
      </div>

      {/* Plan cards */}
      <div>
        <h2 className="font-semibold text-stone-700 dark:text-stone-200 mb-3 text-sm uppercase tracking-wide">
          {t("subscription.availablePlans")}
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {PLANS.map((plan) => {
            const isCurrent = sub?.plan === plan.id;
            return (
              <div
                key={plan.id}
                className={`rounded-xl border p-4 space-y-3 transition-all ${
                  isCurrent
                    ? "border-teal-400 bg-teal-50 dark:bg-teal-900/30"
                    : "border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 hover:border-stone-300 dark:hover:border-stone-600"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-stone-800 dark:text-stone-100">{t(`subscription.plans.${plan.id}`)}</span>
                  <div className="flex items-center gap-1.5">
                    {isCurrent && <CheckCircle weight="duotone" className="size-4 text-teal-600 dark:text-teal-400" />}
                    <span className="text-sm text-stone-500 dark:text-stone-400">{t(`subscription.prices.${plan.id}`)}</span>
                  </div>
                </div>
                <ul className="space-y-1">
                  {plan.featureKeys.map((featureKey) => (
                    <li key={featureKey} className="text-xs text-stone-600 flex items-start gap-1.5 dark:text-stone-300">
                      <span className="mt-0.5 text-stone-500 dark:text-stone-400">•</span>
                      {t(`subscription.features.${featureKey}`)}
                    </li>
                  ))}
                </ul>
                {!isCurrent && (
                  <p className="text-xs text-stone-500 dark:text-stone-400 italic">
                    {t("subscription.contactToUpgrade", { plan: t(`subscription.plans.${plan.id}`) })}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
