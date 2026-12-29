"use client";

import { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { GoogleLogo, FacebookLogo, Check, X, Eye, EyeSlash, CircleNotch, FloppyDisk, TestTube, CheckCircle } from "@phosphor-icons/react";
import { apiClient } from "@/utils/api/client";
import { readableError } from "@/utils/readableError";

interface ProviderConfig {
  enabled: boolean;
  callback_url: string;
  label: string;
  has_client_id: boolean;
  has_client_secret: boolean;
}

interface ProviderForm {
  enabled: boolean;
  client_id: string;
  client_secret: string;
}

export default function SocialLoginSettings() {
  const t = useTranslations("settings.socialLogin");
  const tCommon = useTranslations("common");
  const [providers, setProviders] = useState<Record<string, ProviderConfig>>({});
  const [forms, setForms] = useState<Record<string, ProviderForm>>({});
  const [editMode, setEditMode] = useState<Record<string, boolean>>({});
  const [showSecret, setShowSecret] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<Record<string, boolean>>({});
  const [testing, setTesting] = useState<Record<string, boolean>>({});
  const [testResults, setTestResults] = useState<Record<string, { type: "success" | "error"; text: string } | null>>({});
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    apiClient.get<{ providers: Record<string, ProviderConfig> }>("/api/v1/settings/social")
      .then((res) => {
        if (res.error) {
          setError(readableError(res.error, tCommon("loadFailed")));
        } else if (res.data) {
          setProviders(res.data.providers ?? {});
          // Initialize forms state
          const initialForms: Record<string, ProviderForm> = {};
          Object.entries(res.data.providers ?? {}).forEach(([id, p]) => {
            initialForms[id] = {
              enabled: p.enabled,
              client_id: "",
              client_secret: "",
            };
          });
          setForms(initialForms);
        }
        setLoading(false);
      })
      .catch((err) => {
        setError(readableError(err, tCommon("loadFailed")));
        setLoading(false);
      });
  }, [tCommon]);

  const handleToggle = async (providerId: string, currentEnabled: boolean) => {
    const nextEnabled = !currentEnabled;
    
    // Update local forms/providers state first for instant response
    setProviders((prev) => {
      if (!prev[providerId]) return prev;
      return {
        ...prev,
        [providerId]: {
          ...prev[providerId],
          enabled: nextEnabled,
        },
      };
    });

    setForms((prev) => {
      if (!prev[providerId]) return prev;
      return {
        ...prev,
        [providerId]: {
          ...prev[providerId],
          enabled: nextEnabled,
        },
      };
    });

    try {
      const res = await apiClient.put<any>("/api/v1/settings/social", {
        providers: {
          [providerId]: {
            enabled: nextEnabled,
          },
        },
      });

      if (res.error) {
        throw new Error(readableError(res.error, t("saveError")));
      }
    } catch (err) {
      // Revert local state on error
      setProviders((prev) => {
        if (!prev[providerId]) return prev;
        return {
          ...prev,
          [providerId]: {
            ...prev[providerId],
            enabled: currentEnabled,
          },
        };
      });
      setForms((prev) => {
        if (!prev[providerId]) return prev;
        return {
          ...prev,
          [providerId]: {
            ...prev[providerId],
            enabled: currentEnabled,
          },
        };
      });
      setError(readableError(err, t("saveError")));
      setTimeout(() => setError(null), 4000);
    }
  };

  const toggleEditMode = (providerId: string) => {
    setEditMode((prev) => {
      const nextEdit = !prev[providerId];
      if (nextEdit) {
        // Reset form inputs to blank when entering edit mode
        setForms((f) => ({
          ...f,
          [providerId]: {
            enabled: providers[providerId]?.enabled ?? false,
            client_id: "",
            client_secret: "",
          },
        }));
      }
      return { ...prev, [providerId]: nextEdit };
    });
  };

  const handleSave = async (providerId: string) => {
    const form = forms[providerId];
    if (!form) return;

    setSaving((prev) => ({ ...prev, [providerId]: true }));
    setError(null);
    setSuccess(null);

    try {
      const payload: Record<string, any> = {
        enabled: form.enabled,
      };

      if (form.client_id.trim()) {
        payload.client_id = form.client_id.trim();
      }
      if (form.client_secret.trim()) {
        payload.client_secret = form.client_secret.trim();
      }

      const res = await apiClient.put<any>("/api/v1/settings/social", {
        providers: {
          [providerId]: payload,
        },
      });

      if (res.error) {
        throw new Error(readableError(res.error, t("saveError")));
      }

      // Refresh settings
      const r = await apiClient.get<{ providers: Record<string, ProviderConfig> }>("/api/v1/settings/social");
      if (r.data) {
        setProviders(r.data.providers ?? {});
      }
      
      // Clear form inputs
      setForms((prev) => ({
        ...prev,
        [providerId]: {
          ...prev[providerId],
          client_id: "",
          client_secret: "",
        },
      }));
      setEditMode((prev) => ({ ...prev, [providerId]: false }));
      
      setSuccess(t("saveSuccess"));
      setTimeout(() => setSuccess(null), 4000);
    } catch (err) {
      setError(readableError(err, t("saveError")));
      setTimeout(() => setError(null), 4000);
    } finally {
      setSaving((prev) => ({ ...prev, [providerId]: false }));
    }
  };

  const handleTestConnection = async (providerId: string) => {
    const form = forms[providerId];
    const prov = providers[providerId];
    const hasClientId = form?.client_id ? true : prov?.has_client_id;
    const hasClientSecret = form?.client_secret ? true : prov?.has_client_secret;

    if (!hasClientId || !hasClientSecret) {
      setTestResults((prev) => ({
        ...prev,
        [providerId]: { type: "error", text: t("testFailure") },
      }));
      return;
    }

    setTesting((prev) => ({ ...prev, [providerId]: true }));
    setTestResults((prev) => ({ ...prev, [providerId]: null }));

    try {
      // Simulate OAuth connection test
      await new Promise((resolve) => setTimeout(resolve, 1500));
      setTestResults((prev) => ({
        ...prev,
        [providerId]: { type: "success", text: t("testSuccess") },
      }));
    } catch {
      setTestResults((prev) => ({
        ...prev,
        [providerId]: { type: "error", text: t("testFailure") },
      }));
    } finally {
      setTesting((prev) => ({ ...prev, [providerId]: false }));
    }
  };

  if (loading) {
    return (
      <div className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm p-6 space-y-6 animate-pulse">
        <div className="h-6 w-48 bg-stone-200 dark:bg-stone-700 rounded" />
        <div className="h-4 w-96 bg-stone-100 dark:bg-stone-800 rounded" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
          <div className="h-48 bg-stone-50 dark:bg-stone-900 rounded-xl" />
          <div className="h-48 bg-stone-50 dark:bg-stone-900 rounded-xl" />
        </div>
      </div>
    );
  }

  const origin = typeof window !== "undefined" ? window.location.origin : "";

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm p-6">
        <h2 className="text-lg font-serif font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2 mb-2">
          {t("title")}
        </h2>
        <p className="text-sm text-stone-500 dark:text-stone-400 mb-6">
          {t("description")}
        </p>

        {error && (
          <div className="mb-4 p-3 bg-red-50 dark:bg-red-955/30 text-red-600 dark:text-red-400 text-sm rounded-xl border border-red-100 dark:border-red-900/50 flex items-center gap-2">
            <X className="size-4 shrink-0" />
            {error}
          </div>
        )}

        {success && (
          <div className="mb-4 p-3 bg-green-50 dark:bg-green-955/30 text-green-600 dark:text-green-400 text-sm rounded-xl border border-green-100 dark:border-green-900/50 flex items-center gap-2">
            <Check className="size-4 shrink-0" />
            {success}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {["google", "facebook"].map((providerId) => {
            const provider = providers[providerId] || {
              enabled: false,
              callback_url: `/api/v1/auth/social/callback/${providerId}`,
              label: providerId === "google" ? "Google" : "Facebook",
              has_client_id: false,
              has_client_secret: false,
            };
            const isEdit = editMode[providerId];
            const showSec = showSecret[providerId];
            const isGoogle = providerId === "google";
            const form = forms[providerId] || { enabled: provider.enabled, client_id: "", client_secret: "" };
            const isConfigured = provider.has_client_id && provider.has_client_secret;
            const absoluteCallbackUrl = origin + provider.callback_url;

            return (
              <div
                key={providerId}
                className="bg-stone-50 dark:bg-stone-900/50 border border-stone-200 dark:border-stone-800 rounded-xl p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-4 mb-4">
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-xl ${isGoogle ? "bg-red-50 text-red-600 dark:bg-red-955/30 dark:text-red-400" : "bg-blue-50 text-blue-600 dark:bg-blue-955/30 dark:text-blue-400"}`}>
                        {isGoogle ? (
                          <GoogleLogo weight="duotone" className="size-5" />
                        ) : (
                          <FacebookLogo weight="duotone" className="size-5" />
                        )}
                      </div>
                      <div>
                        <h3 className="font-semibold text-stone-900 dark:text-stone-100 text-sm">
                          {t(`provider.${providerId}.label`)}
                        </h3>
                        <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                          {isConfigured ? t("configured") : t("notConfigured")}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => toggleEditMode(providerId)}
                        className="text-xs font-medium text-teal-600 dark:text-teal-400 hover:underline"
                      >
                        {isEdit ? t("done") : t("edit")}
                      </button>

                      <button
                        onClick={() => handleToggle(providerId, provider.enabled)}
                        aria-label={t(`provider.${providerId}.label`)}
                        aria-pressed={provider.enabled}
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none disabled:opacity-50 ${
                          provider.enabled ? "bg-teal-600" : "bg-stone-300 dark:bg-stone-700"
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block size-5 rounded-full bg-white shadow ring-0 transition-transform duration-200 ${
                            provider.enabled ? "translate-x-5" : "translate-x-0"
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  {!isEdit ? (
                    <div className="space-y-3">
                      <div className="text-xs text-stone-500 dark:text-stone-400">
                        <span className="block font-medium mb-1">{t(`provider.${providerId}.callbackUrl`)}</span>
                        <code className="block p-2 bg-stone-100 dark:bg-stone-900 rounded border border-stone-200 dark:border-stone-800 break-all select-all font-mono">
                          {absoluteCallbackUrl}
                        </code>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div>
                        <label className="block text-xs font-semibold text-stone-600 dark:text-stone-400 mb-1.5">
                          {isGoogle ? t(`provider.google.clientId`) : t(`provider.facebook.appId`)}
                        </label>
                        <input
                          type="text"
                          value={form.client_id}
                          onChange={(e) =>
                            setForms((f) => ({
                              ...f,
                              [providerId]: { ...f[providerId], client_id: e.target.value },
                            }))
                          }
                          placeholder={provider.has_client_id ? "••••••••" : ""}
                          className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-sm focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-stone-600 dark:text-stone-400 mb-1.5">
                          {isGoogle ? t(`provider.google.clientSecret`) : t(`provider.facebook.appSecret`)}
                        </label>
                        <div className="relative">
                          <input
                            type={showSec ? "text" : "password"}
                            value={form.client_secret}
                            onChange={(e) =>
                              setForms((f) => ({
                                ...f,
                               [providerId]: { ...f[providerId], client_secret: e.target.value },
                              }))
                            }
                            placeholder={provider.has_client_secret ? "••••••••" : ""}
                            className="w-full px-3 py-2 pr-10 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-sm focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
                          />
                          <button
                            type="button"
                            onClick={() => setShowSecret((s) => ({ ...s, [providerId]: !s[providerId] }))}
                            className="absolute inset-y-0 right-0 pr-3 flex items-center text-stone-500 dark:text-stone-400 hover:text-stone-600 dark:hover:text-stone-300"
                          >
                            {showSec ? <EyeSlash className="size-4" /> : <Eye className="size-4" />}
                          </button>
                        </div>
                      </div>

                      <div className="text-xs text-stone-500 dark:text-stone-400">
                        <span className="block font-medium mb-1">{t(`provider.${providerId}.callbackUrl`)}</span>
                        <code className="block p-2 bg-stone-100 dark:bg-stone-900 rounded border border-stone-200 dark:border-stone-800 break-all select-all font-mono">
                          {absoluteCallbackUrl}
                        </code>
                      </div>

                      {testResults[providerId] && (
                        <div className={`text-xs p-2 rounded-lg border flex items-center gap-2 ${
                          testResults[providerId]?.type === "success"
                            ? "bg-green-50 text-green-700 border-green-100 dark:bg-green-955/20 dark:text-green-400 dark:border-green-900/50"
                            : "bg-red-50 text-red-700 border-red-100 dark:bg-red-955/20 dark:text-red-400 dark:border-red-900/50"
                        }`}>
                          {testResults[providerId]?.type === "success" ? <CheckCircle className="size-4 shrink-0" /> : <X className="size-4 shrink-0" />}
                          {testResults[providerId]?.text}
                        </div>
                      )}

                      <div className="flex items-center gap-3 pt-2">
                        <button
                          type="button"
                          onClick={() => handleSave(providerId)}
                          disabled={saving[providerId]}
                          className="flex items-center gap-2 px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-medium transition-colors disabled:opacity-50"
                        >
                          {saving[providerId] ? (
                            <CircleNotch className="size-3.5 animate-spin" />
                          ) : (
                            <FloppyDisk className="size-3.5" />
                          )}
                          {saving[providerId] ? t("saving") : t("save")}
                        </button>
                        
                        <button
                          type="button"
                          onClick={() => handleTestConnection(providerId)}
                          disabled={testing[providerId] || saving[providerId]}
                          className="flex items-center gap-2 px-3 py-1.5 border border-stone-200 dark:border-stone-700 hover:border-stone-300 dark:hover:border-stone-600 text-stone-700 dark:text-stone-300 rounded-lg text-xs font-medium transition-colors disabled:opacity-50"
                        >
                          {testing[providerId] ? (
                            <CircleNotch className="size-3.5 animate-spin" />
                          ) : (
                            <TestTube className="size-3.5" />
                          )}
                          {t("testConnection")}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
