import { planLimits } from "@/lib/assistant/quota";
import { getDb } from "@/lib/db";
import { getIsAdmin } from "@/utils/auth/queries";
import {Cpu} from "@phosphor-icons/react/ssr"
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import PlatformAIForm from "@/components/PlatformAIForm";

export default async function AdminAISettingsPage() {
  const t = await getTranslations("admin");
  // TODO: restrict to super_admin role once that role is added
  if (!(await getIsAdmin())) redirect("/dashboard");

  const db = getDb();
  const limits = await planLimits();

  const { data: settings } = await db
    .from("family_settings")
    .select("setting_key, setting_value")
    .in("setting_key", ["platform_ai_api_key", "platform_ai_model", "platform_ai_base_url"])
    .execute();

  const map = Object.fromEntries(
    (settings ?? []).map((r: { setting_key: string; setting_value: string | null }) => [
      r.setting_key,
      r.setting_value ?? "",
    ]),
  );

  return (
    <div className="max-w-2xl mx-auto space-y-6 px-4 sm:px-6 py-8">
      <div className="flex items-center gap-3">
        <Cpu weight="duotone" className="size-6 text-amber-600 dark:text-amber-400" />
        <div>
          <h1 className="text-2xl font-serif font-bold text-stone-900 dark:text-stone-100">{t("aiSettings.title")}</h1>
          <p className="text-sm text-stone-500 mt-0.5 dark:text-stone-400">
            {t("aiSettings.description")}
          </p>
        </div>
      </div>

      <PlatformAIForm
        initialApiKey={map["platform_ai_api_key"] ?? ""}
        initialModel={map["platform_ai_model"] ?? ""}
        initialBaseUrl={map["platform_ai_base_url"] ?? ""}
        initialLimits={limits}
        localModel={process.env.LOCAL_AI_URL ? process.env.LOCAL_AI_MODEL || "default" : null}
      />

      <div className="rounded-xl border border-teal-100 bg-teal-50 p-4 text-sm text-teal-800 space-y-1 dark:border-teal-800 dark:bg-teal-900/30 dark:text-teal-300">
        <p className="font-medium">{t("aiSettings.noteTitle")}</p>
        <ul className="list-disc list-inside space-y-0.5 text-teal-700 dark:text-teal-300">
          <li>{t("aiSettings.notes.platformKey")}</li>
          <li>
            {t("aiSettings.notes.storagePrefix")} <code>family_settings</code>. {t("aiSettings.notes.storageSuffix")}
          </li>
          <li>{t("aiSettings.notes.override")}</li>
        </ul>
      </div>
    </div>
  );
}
