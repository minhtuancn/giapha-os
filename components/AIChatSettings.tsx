"use client";

import { apiClient } from "@/utils/api/client";
import {Robot, CheckCircle, Eye, EyeSlash, CircleNotch, FloppyDisk, TestTube} from "@phosphor-icons/react"
import { useTranslations } from "next-intl";
import { useCallback, useState } from "react";

interface AIChatSettingsProps {
  initial?: {
    provider: string;
    model: string;
    base_url: string;
    api_key_hint: string | null;
    is_active: boolean;
    configured: boolean;
  } | null;
}

const PROVIDERS = ["openai", "anthropic", "openrouter", "custom"];

const MODEL_SUGGESTIONS: Record<string, string[]> = {
  openai: ["gpt-4o-mini", "gpt-4o", "gpt-4-turbo", "o1-mini"],
  anthropic: ["claude-3-5-sonnet", "claude-3-opus", "claude-3-haiku"],
  openrouter: ["openai/gpt-4o-mini", "anthropic/claude-3.5-sonnet", "google/gemini-pro"],
  custom: [],
};

export default function AIChatSettings({ initial }: AIChatSettingsProps) {
  const t = useTranslations("admin");
  const [provider, setProvider] = useState(initial?.provider ?? "openai");
  const [model, setModel] = useState(initial?.model ?? "gpt-4o-mini");
  const [baseUrl, setBaseUrl] = useState(
    initial?.base_url ?? "https://api.openai.com/v1",
  );
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [isActive, setIsActive] = useState(initial?.is_active ?? true);

  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<"ok" | "fail" | null>(null);
  const [testError, setTestError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleProviderChange = (p: string) => {
    setProvider(p);
    if (p === "custom") {
      setBaseUrl("");
    } else if (p === "openai") {
      setBaseUrl("https://api.openai.com/v1");
    } else if (p === "anthropic") {
      setBaseUrl("https://api.anthropic.com/v1");
    } else if (p === "openrouter") {
      setBaseUrl("https://openrouter.ai/api/v1");
    }
  };

  const handleSave = useCallback(async () => {
    setSaving(true);
    setError(null);
    setSuccess(false);
    try {
      const res = await apiClient.put("/api/v1/ai/config", {
        provider,
        model,
        base_url: baseUrl,
        api_key: apiKey, // empty = keep existing
        is_active: isActive,
      });
      if (res.error) throw new Error(res.error.message || t("aiChat.errors.saveFailed"));
      setSuccess(true);
      setApiKey("");
      setTimeout(() => setSuccess(false), 3000);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("aiChat.errors.saveFailed"));
    } finally {
      setSaving(false);
    }
  }, [apiKey, baseUrl, isActive, model, provider, t]);

  const handleTest = useCallback(async () => {
    setTesting(true);
    setTestResult(null);
    setTestError(null);
    try {
      const res = await apiClient.post("/api/v1/ai/config/test", {});
      if (res.error) throw new Error(res.error.message || t("aiChat.errors.testFailed"));
      const data = res.data as { ok: boolean; error?: string };
      if (data.ok) {
        setTestResult("ok");
      } else {
        setTestResult("fail");
        setTestError(data.error || t("aiChat.errors.connectionFailed"));
      }
    } catch (e) {
      setTestResult("fail");
      setTestError(e instanceof Error ? e.message : t("aiChat.errors.testFailed"));
    } finally {
      setTesting(false);
    }
  }, [t]);

  return (
    <div className="bg-white dark:bg-stone-800 rounded-2xl shadow-sm border border-stone-200 dark:border-stone-700 p-6">
      <div className="flex items-center gap-3 mb-6">
        <div className="size-10 rounded-xl bg-teal-50 dark:bg-teal-900/30 flex items-center justify-center">
          <Robot weight="duotone" className="size-5 text-teal-600 dark:text-teal-400" />
        </div>
        <div>
          <h2 className="text-lg font-semibold text-stone-800 dark:text-stone-100">
            {t("aiChat.title")}
          </h2>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            {initial?.configured
              ? t("aiChat.status.configured", { hint: initial.api_key_hint ?? "" })
              : t("aiChat.status.notConfigured")}
          </p>
        </div>
      </div>

      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-stone-600 dark:text-stone-300 mb-1.5">
            {t("aiChat.provider.label")}
          </label>
          <select
            value={provider}
            onChange={(e) => handleProviderChange(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 text-sm focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 outline-none"
          >
            {PROVIDERS.map((providerOption) => (
              <option key={providerOption} value={providerOption}>
                {t(`aiChat.provider.options.${providerOption}`)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-stone-600 dark:text-stone-300 mb-1.5">
            {t("aiChat.model.label")}
          </label>
          <input
            list="model-suggestions"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            placeholder="gpt-4o-mini"
            className="w-full px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 text-sm focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 outline-none"
          />
          <datalist id="model-suggestions">
            {(MODEL_SUGGESTIONS[provider] || []).map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        </div>

        <div>
          <label className="block text-sm font-medium text-stone-600 dark:text-stone-300 mb-1.5">
            {t("aiChat.baseUrl.label")}
          </label>
          <input
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            placeholder="https://api.openai.com/v1"
            className="w-full px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 text-sm focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 outline-none"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-stone-600 dark:text-stone-300 mb-1.5">
            {t("aiChat.apiKey.label")} {initial?.configured && <span className="text-stone-500 dark:text-stone-400">{t("aiChat.apiKey.keepExisting")}</span>}
          </label>
          <div className="relative">
            <input
              type={showKey ? "text" : "password"}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="sk-..."
              className="w-full px-3 py-2 pr-10 rounded-lg border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 text-sm focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 outline-none"
            />
            <button
              type="button"
              onClick={() => setShowKey(!showKey)}
              className="absolute inset-y-0 right-0 pr-3 flex items-center text-stone-500 dark:text-stone-400 hover:text-stone-600 dark:hover:text-stone-300"
              aria-label={showKey ? t("aiChat.apiKey.hide") : t("aiChat.apiKey.show")}
            >
              {showKey ? <EyeSlash weight="duotone" className="size-4" /> : <Eye weight="duotone" className="size-4" />}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id="ai-active"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="rounded border-stone-300 text-teal-600 focus:ring-teal-500 dark:border-stone-600 dark:text-teal-400"
          />
          <label htmlFor="ai-active" className="text-sm text-stone-600 dark:text-stone-300">
            {t("aiChat.enable")}
          </label>
        </div>

        {error && (
          <p className="text-sm text-rose-600 bg-rose-50 dark:bg-rose-900/20 border border-rose-100 dark:border-rose-800 rounded-lg p-2 dark:text-rose-400">
            {error}
          </p>
        )}

        <div className="flex items-center gap-3 pt-2">
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-600 text-white text-sm font-medium hover:bg-teal-700 transition-colors disabled:opacity-50"
          >
            {saving ? <CircleNotch className="size-4 animate-spin" /> : <FloppyDisk weight="duotone" className="size-4" />}
            {t("aiChat.actions.save")}
          </button>
          <button
            onClick={handleTest}
            disabled={testing || saving}
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-stone-300 dark:border-stone-600 text-stone-600 dark:text-stone-300 text-sm font-medium hover:bg-stone-50 dark:hover:bg-stone-700 transition-colors disabled:opacity-50"
          >
            {testing ? <CircleNotch className="size-4 animate-spin" /> : <TestTube weight="duotone" className="size-4" />}
            {t("aiChat.actions.testConnection")}
          </button>
          {success && <CheckCircle weight="duotone" className="size-5 text-emerald-500" />}
        </div>

        {testResult === "ok" && (
          <p className="text-sm text-emerald-600 flex items-center gap-1.5 dark:text-emerald-400">
            <CheckCircle weight="duotone" className="size-4" /> {t("aiChat.success.connection")}
          </p>
        )}
        {testResult === "fail" && (
          <p className="text-sm text-rose-600 bg-rose-50 dark:bg-rose-900/20 border border-rose-100 dark:border-rose-800 rounded-lg p-2 dark:text-rose-400">
            {testError || t("aiChat.errors.connectionFailed")}
          </p>
        )}
      </div>
    </div>
  );
}
