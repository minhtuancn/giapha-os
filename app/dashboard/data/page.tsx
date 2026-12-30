import PageFrame from "@/components/PageFrame";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import DataImportExport from "@/components/DataImportExport";
import { getFamilyPermissions } from "@/utils/auth/family-access";

export default async function DataManagementPage() {
  const { isAdmin } = await getFamilyPermissions();
  if (!isAdmin) redirect("/dashboard");
  const t = await getTranslations("dataManagement");

  return (
    <PageFrame width="list" title={t("title")} description={t("description")}>

        <DataImportExport />
    </PageFrame>
  );
}
