"use client";

import { apiClient } from "@/utils/api/client";
import { Bot, CheckCircle2, Eye, EyeOff, Loader2, Save, TestTube2 } from "lucide-react";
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

const PROVIDERS = [
  { value: "openai", label: "OpenAI" },
  { value: "anthropic", label: "Anthropic" },
  { value: "openrouter", label: "OpenRouter" },
  { value: "custom", label: "Custom (OpenAI-compatible)" },
];

const MODEL_SUGGESTIONS: Record<string, string[]> = {
  openai: ["gpt-4o-mini", "gpt-4o", "gpt-4-turbo", "o1-mini"],
  anthropic: ["claude-3-5-sonnet", "claude-3-opus", "claude-3-haiku"],
  openrouter: ["openai/gpt-4o-mini", "anthropic/claude-3.5-sonnet", "google/gemini-pro"],
  custom: [],
};

export default function AIChatSettings({ initial }: AIChatSettingsProps) {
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
      if (res.error) throw new Error(res.error.message || "Save failed");
      setSuccess(true);
      setApiKey("");
      setTimeout(() => setSuccess(false), 3000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lưu thất bại");
    } finally {
      setSaving(false);
    }
  }, [provider, model, baseUrl, apiKey, isActive]);

  const handleTest = useCallback(async () => {
    setTesting(true);
    setTestResult(null);
    setTestError(null);
    try {
      const res = await apiClient.post("/api/v1/ai/config/test", {});
      if (res.error) throw new Error(res.error.message || "Test failed");
      const data = res.data as { ok: boolean; error?: string };
      if (data.ok) {
        setTestResult("ok");
      } else {
        setTestResult("fail");
        setTestError(data.error || "Connection failed");
      }
    } catch (e) {
      setTestResult("fail");
      setTestError(e instanceof Error ? e.message : "Test failed");
    } finally {
      setTesting(false);
    }
  }, []);

  return (
    <div className="bg-white dark:bg-stone-800 rounded-2xl shadow-sm border border-stone-200 dark:border-stone-700 p-6">
      <div className="flex items-center gap-3 mb-6">
        <div className="size-10 rounded-xl bg-violet-50 dark:bg-violet-900/30 flex items-center justify-center">
          <Bot className="size-5 text-violet-600" />
        </div>
        <div>
          <h2 className="text-lg font-semibold text-stone-800 dark:text-stone-100">
            Cấu hình AI Chat
          </h2>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            {initial?.configured
              ? `Đã cấu hình${initial.api_key_hint ? ` (${initial.api_key_hint})` : ""}`
              : "Chưa cấu hình"}
          </p>
        </div>
      </div>

      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-stone-600 dark:text-stone-300 mb-1.5">
            Provider
          </label>
          <select
            value={provider}
            onChange={(e) => handleProviderChange(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 text-sm focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20 outline-none"
          >
            {PROVIDERS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-stone-600 dark:text-stone-300 mb-1.5">
            Model
          </label>
          <input
            list="model-suggestions"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            placeholder="gpt-4o-mini"
            className="w-full px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 text-sm focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20 outline-none"
          />
          <datalist id="model-suggestions">
            {(MODEL_SUGGESTIONS[provider] || []).map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        </div>

        <div>
          <label className="block text-sm font-medium text-stone-600 dark:text-stone-300 mb-1.5">
            Base URL
          </label>
          <input
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            placeholder="https://api.openai.com/v1"
            className="w-full px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 text-sm focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20 outline-none"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-stone-600 dark:text-stone-300 mb-1.5">
            API Key {initial?.configured && <span className="text-stone-400">(để trống = giữ nguyên)</span>}
          </label>
          <div className="relative">
            <input
              type={showKey ? "text" : "password"}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="sk-..."
              className="w-full px-3 py-2 pr-10 rounded-lg border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 text-sm focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20 outline-none"
            />
            <button
              type="button"
              onClick={() => setShowKey(!showKey)}
              className="absolute inset-y-0 right-0 pr-3 flex items-center text-stone-400 hover:text-stone-600"
              aria-label={showKey ? "Hide key" : "Show key"}
            >
              {showKey ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id="ai-active"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="rounded border-stone-300 text-violet-600 focus:ring-violet-500"
          />
          <label htmlFor="ai-active" className="text-sm text-stone-600 dark:text-stone-300">
            Kích hoạt AI Chat
          </label>
        </div>

        {error && (
          <p className="text-sm text-red-600 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-800 rounded-lg p-2">
            {error}
          </p>
        )}

        <div className="flex items-center gap-3 pt-2">
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-violet-600 text-white text-sm font-medium hover:bg-violet-700 transition-colors disabled:opacity-50"
          >
            {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
            Lưu
          </button>
          <button
            onClick={handleTest}
            disabled={testing || saving}
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-stone-300 dark:border-stone-600 text-stone-600 dark:text-stone-300 text-sm font-medium hover:bg-stone-50 dark:hover:bg-stone-700 transition-colors disabled:opacity-50"
          >
            {testing ? <Loader2 className="size-4 animate-spin" /> : <TestTube2 className="size-4" />}
            Test kết nối
          </button>
          {success && <CheckCircle2 className="size-5 text-emerald-500" />}
        </div>

        {testResult === "ok" && (
          <p className="text-sm text-emerald-600 flex items-center gap-1.5">
            <CheckCircle2 className="size-4" /> Kết nối thành công!
          </p>
        )}
        {testResult === "fail" && (
          <p className="text-sm text-red-600 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-800 rounded-lg p-2">
            {testError || "Kết nối thất bại"}
          </p>
        )}
      </div>
    </div>
  );
}
