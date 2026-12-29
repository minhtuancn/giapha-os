"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import type { ModelView } from "@/lib/assistant/platform";
import type { Tested } from "@/lib/assistant/providers";
import { apiClient } from "@/utils/api/client";
import ModelForm, { type ModelInput, problemOf } from "./ModelForm";

const ADDRESS = "/api/v1/ai/config";
type View = ModelView & { enabled: boolean };

const save = async ({ baseUrl, model, apiKey, provider, enabled }: ModelInput) => {
  const { data, error } = apiKey === null
    ? await apiClient.delete<View>(ADDRESS)
    : await apiClient.put<View>(ADDRESS, { provider, model, base_url: baseUrl, api_key: apiKey, is_active: enabled });
  return data ?? problemOf(error?.code);
};
const test = async () => (await apiClient.post<Tested>(`${ADDRESS}/test`, {})).data ?? null;

/** The model a family brings itself. It is asked before those of the server. */
export default function AIChatSettings({ initial, superAdmin }: { initial: View; superAdmin: boolean }) {
  const t = useTranslations("admin.platformAi");
  return (
    <div className="space-y-4">
      <ModelForm id="family" title={t("familyTitle")} initial={initial} services onSave={save} onTest={test}>{t("familyHelp")}</ModelForm>
      <p className="text-sm text-stone-600 dark:text-stone-300">
        {t("privateHelp")}{" "}
        {superAdmin && <Link href="/admin/ai-settings" className="inline-flex min-h-11 items-center text-teal-700 underline dark:text-teal-300">{t("openPlatform")}</Link>}
      </p>
    </div>
  );
}
