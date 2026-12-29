"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { customFetch } from "@/utils/api/fetch";
import { readableError } from "@/utils/readableError";

type OcrConfig = {
  configured: boolean;
  provider?: "google-vision" | "tesseract";
  is_active?: boolean;
};

interface OcrSettingsProps {
  role: "admin" | "editor" | "member";
}

export default function OcrSettings({ role }: OcrSettingsProps) {
  const t = useTranslations("graveOcr");
  const [config, setConfig] = useState<OcrConfig | null>(null);
  const [provider, setProvider] = useState<"google-vision" | "tesseract">("tesseract");
  const [apiKey, setApiKey] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (role !== "admin") return;
    void customFetch("/api/v1/ocr/config")
      .then(async (response) => response.ok ? response.json() as Promise<OcrConfig> : null)
      .then((savedConfig) => {
        if (!savedConfig) return;
        setConfig(savedConfig);
        if (savedConfig.provider) setProvider(savedConfig.provider);
        if (savedConfig.is_active !== undefined) setIsActive(savedConfig.is_active);
      });
  }, [role]);

  async function handleSave() {
    if (role !== "admin") return;
    setIsSaving(true);
    setMessage(null);
    try {
      const response = await customFetch("/api/v1/ocr/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, api_key: apiKey || undefined, is_active: isActive }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? t("scanFailed"));
      setApiKey("");
      setConfig({ configured: true, provider, is_active: isActive });
      setMessage(t("configured"));
    } catch (saveError) {
      setMessage(readableError(saveError, t("scanFailed")));
    } finally {
      setIsSaving(false);
    }
  }

  if (role !== "admin") return null;

  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm dark:border-stone-700 dark:bg-stone-800">
      <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">{t("config")}</h2>
      <div className="mt-4 space-y-4">
        <div>
          <label htmlFor="ocr-provider" className="block text-sm font-medium text-stone-700 dark:text-stone-200">{t("provider")}</label>
          <select id="ocr-provider" value={provider} onChange={(event) => setProvider(event.target.value as "google-vision" | "tesseract")} className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-600 dark:bg-stone-900">
            <option value="tesseract">Tesseract</option>
            <option value="google-vision">Google Vision</option>
          </select>
        </div>
        {provider === "google-vision" && (
          <div>
            <label htmlFor="ocr-api-key" className="block text-sm font-medium text-stone-700 dark:text-stone-200">{t("apiKey")}</label>
            <input id="ocr-api-key" type="password" autoComplete="off" value={apiKey} onChange={(event) => setApiKey(event.target.value)} className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-600 dark:bg-stone-900" />
          </div>
        )}
        {config && <p role="status" className="text-sm text-stone-600 dark:text-stone-300">{config.configured ? t("configured") : t("notConfigured")}</p>}
        <label className="flex items-center gap-2 text-sm text-stone-700 dark:text-stone-200">
          <input type="checkbox" checked={isActive} onChange={(event) => setIsActive(event.target.checked)} />
          {t("active")}
        </label>
        {message && <p role="status" className="text-sm text-stone-600 dark:text-stone-300">{message}</p>}
        <button type="button" onClick={handleSave} disabled={isSaving} className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-50">{isSaving ? t("processing") : t("save")}</button>
      </div>
    </section>
  );
}
