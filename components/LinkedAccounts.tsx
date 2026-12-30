"use client";

import { customFetch } from "@/utils/api/fetch";
import { useState, useEffect, Suspense } from "react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { GoogleLogo, FacebookLogo, Link as LinkIcon, LinkBreak, CircleNotch } from "@phosphor-icons/react";

interface LinkedAccount {
  provider: string;
  email: string | null;
  avatar_url: string | null;
  created_at: string;
}

interface ProviderStatus {
  available: boolean;
  label: string;
}

function LinkedAccountsContent() {
  const t = useTranslations("settings.linkedAccounts");
  const searchParams = useSearchParams();
  
  const [linked, setLinked] = useState<LinkedAccount[]>([]);
  const [availableProviders, setAvailableProviders] = useState<Record<string, ProviderStatus>>({
    google: { available: false, label: "Google" },
    facebook: { available: false, label: "Facebook" },
  });
  const [loading, setLoading] = useState(true);
  const [unlinkLoading, setUnlinkLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(searchParams.get("error") || null);
  const [success, setSuccess] = useState<string | null>(searchParams.get("success") || null);

  useEffect(() => {
    Promise.all([
      customFetch("/api/v1/auth/social/link").then((r) => r.json()),
      fetch("/api/v1/settings/social/status").then((r) => r.json()),
    ])
      .then(([linkData, statusData]) => {
        setLinked(linkData.linked ?? []);
        // Map status to known providers
        setAvailableProviders((prev) => {
          const nextProviders = { ...prev };
          for (const [id, status] of Object.entries(statusData) as [string, any][]) {
            if (nextProviders[id]) {
              nextProviders[id] = {
                ...nextProviders[id],
                available: status.available,
              };
            }
          }
          return nextProviders;
        });
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const handleLink = (provider: string) => {
    window.location.assign(`/api/v1/auth/social?provider=${provider}&link=1`);
  };

  const handleUnlink = async (provider: string) => {
    if (!confirm(t("unlinkConfirm"))) return;
    setUnlinkLoading(provider);
    setError(null);
    setSuccess(null);
    try {
      const res = await customFetch(`/api/v1/auth/social/link/${provider}`, { method: "DELETE" });
      const data = await res.json();
      if (res.ok) {
        setLinked((prev) => prev.filter((a) => a.provider !== provider));
        setSuccess(t("unlinkSuccess"));
      } else {
        setError(data.error || t("unlinkError"));
      }
    } catch {
      setError(t("unlinkError"));
    } finally {
      setUnlinkLoading(null);
    }
  };

  const isLinked = (provider: string) =>
    linked.some((a) => a.provider === provider);
  const linkedAccount = (provider: string) =>
    linked.find((a) => a.provider === provider);

  if (loading) {
    return (
      <div className="flex justify-center items-center py-8">
        <CircleNotch weight="duotone" className="size-8 animate-spin text-teal-600 dark:text-teal-400" />
      </div>
    );
  }

  // Get active error or success message from translations if appropriate
  const getDisplayError = (errKey: string) => {
    if (errKey === "already_linked") return t("alreadyLinked");
    if (errKey === "invalid_state" || errKey === "auth_failed") return t("unlinkError");
    if (errKey.includes("last login method")) return t("lastLoginMethod");
    return errKey;
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-stone-500 dark:text-stone-400">
        {t("description")}
      </p>

      {error && (
        <div className="p-3.5 bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 rounded-xl text-sm text-rose-700 dark:text-rose-300">
          {getDisplayError(error)}
        </div>
      )}
      {success && (
        <div className="p-3.5 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-xl text-sm text-emerald-700 dark:text-emerald-300">
          {success === "linked" ? t("linkSuccess") : success}
        </div>
      )}

      {Object.entries(availableProviders).map(([id, provider]) => {
        const linkedActive = isLinked(id);
        const account = linkedAccount(id);
        const isUnlinking = unlinkLoading === id;

        return (
          <div
            key={id}
            className="flex items-center justify-between p-4 bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 shadow-sm"
          >
            <div className="flex items-center gap-3">
              {id === "google" ? (
                <GoogleLogo weight="duotone" className="size-8 text-rose-500" />
              ) : (
                <FacebookLogo weight="duotone" className="size-8 text-blue-600 dark:text-blue-400" />
              )}
              <div>
                <p className="font-medium text-stone-900 dark:text-stone-100">
                  {provider.label}
                </p>
                {linkedActive && account ? (
                  <p className="text-sm text-stone-500 dark:text-stone-400">
                    {account.email || t("linked")}
                  </p>
                ) : (
                  <p className="text-sm text-stone-500 dark:text-stone-500">
                    {t("notLinked")}
                  </p>
                )}
              </div>
            </div>
            {provider.available ? (
              linkedActive ? (
                <button
                  onClick={() => handleUnlink(id)}
                  disabled={isUnlinking}
                  className="text-sm px-3.5 py-2 rounded-xl border border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-700 transition-colors flex items-center gap-2 hover:text-rose-600 hover:border-rose-200 disabled:opacity-50 dark:hover:text-rose-400 dark:hover:border-rose-800"
                >
                  {isUnlinking ? (
                    <CircleNotch weight="duotone" className="size-4 animate-spin text-stone-500 dark:text-stone-400" />
                  ) : (
                    <LinkBreak weight="duotone" className="size-4" />
                  )}
                  {t("unlink")}
                </button>
              ) : (
                <button
                  onClick={() => handleLink(id)}
                  className="text-sm px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white transition-colors flex items-center gap-2"
                >
                  <LinkIcon weight="duotone" className="size-4" />
                  {t("link")}
                </button>
              )
            ) : (
              <span className="text-xs text-stone-500 dark:text-stone-500 italic">
                {t("notEnabled")}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function LinkedAccounts() {
  return (
    <Suspense fallback={
      <div className="flex justify-center items-center py-8">
        <CircleNotch weight="duotone" className="size-8 animate-spin text-teal-600 dark:text-teal-400" />
      </div>
    }>
      <LinkedAccountsContent />
    </Suspense>
  );
}
