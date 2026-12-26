import AIChatSettings from "@/components/AIChatSettings";
import { getActiveFamilyDb, getActiveFamilyId, getFamilyPermissions } from "@/utils/auth/family-access";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

export default async function AIChatSettingsPage() {
  const t = await getTranslations("aiChat");
  const { isAdmin } = await getFamilyPermissions();
  if (!isAdmin) {
    redirect("/dashboard");
  }

  const db = await getActiveFamilyDb();
  const { data } = await db
    .from("ai_configs")
    .select("provider, model, base_url, api_key_hint, is_active")
    .eq("family_id", await getActiveFamilyId())
    .maybeSingle();

  const initial = data
    ? {
        provider: (data as any).provider,
        model: (data as any).model,
        base_url: (data as any).base_url,
        api_key_hint: (data as any).api_key_hint,
        is_active: (data as any).is_active,
        configured: true,
      }
    : null;

  return (
    <div className="max-w-2xl mx-auto py-8 px-4">
      <h1 className="text-2xl font-bold text-stone-800 dark:text-stone-100 mb-6">
        {t("settingsTitle")}
      </h1>
      <AIChatSettings initial={initial} />
    </div>
  );
}
