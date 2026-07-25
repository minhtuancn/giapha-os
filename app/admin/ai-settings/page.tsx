import { getDb } from "@/lib/db";
import { getProfile } from "@/utils/auth/queries";
import {Cpu} from "@phosphor-icons/react/ssr"
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import PlatformAIForm from "@/components/PlatformAIForm";

export default async function AdminAISettingsPage() {
  const t = await getTranslations("admin");
  const profile = await getProfile();
  // TODO: restrict to super_admin role once that role is added
  if (profile?.role !== "admin") redirect("/dashboard");

  const db = getDb();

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
        <Cpu weight="duotone" className="size-6 text-amber-600" />
        <div>
          <h1 className="text-2xl font-serif font-bold text-stone-900">{t("aiSettings.title")}</h1>
          <p className="text-sm text-stone-500 mt-0.5">
            {t("aiSettings.description")}
          </p>
        </div>
      </div>

      <PlatformAIForm
        initialApiKey={map["platform_ai_api_key"] ?? ""}
        initialModel={map["platform_ai_model"] ?? ""}
        initialBaseUrl={map["platform_ai_base_url"] ?? ""}
      />

      <div className="rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-800 space-y-1">
        <p className="font-medium">{t("aiSettings.noteTitle")}</p>
        <ul className="list-disc list-inside space-y-0.5 text-blue-700">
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
