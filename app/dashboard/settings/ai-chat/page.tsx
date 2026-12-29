import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import AIChatSettings from "@/components/AIChatSettings";
import { viewFamilyModel } from "@/lib/assistant/own";
import { getActiveFamilyId, getFamilyPermissions } from "@/utils/auth/family-access";
import { getIsSuperAdmin } from "@/utils/auth/queries";

export default async function AIChatSettingsPage() {
  const [t, familyId, { isAdmin }, superAdmin] = await Promise.all([getTranslations("aiChat"), getActiveFamilyId(), getFamilyPermissions(), getIsSuperAdmin()]);
  if (!isAdmin || !familyId) redirect("/dashboard");

  return (
    <div className="max-w-2xl mx-auto py-8 px-4">
      <h1 className="text-2xl font-bold text-stone-800 dark:text-stone-100 mb-6">{t("settingsTitle")}</h1>
      <AIChatSettings initial={await viewFamilyModel(familyId)} superAdmin={superAdmin} />
    </div>
  );
}
