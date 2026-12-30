import PageFrame from "@/components/PageFrame";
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
    <PageFrame width="reading" title={t("settingsTitle")}>
      <AIChatSettings initial={await viewFamilyModel(familyId)} superAdmin={superAdmin} />
    </PageFrame>
  );
}
