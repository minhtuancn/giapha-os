import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import DataImportExport from "@/components/DataImportExport";
import { getFamilyPermissions } from "@/utils/auth/family-access";

export default async function DataManagementPage() {
  const { isAdmin } = await getFamilyPermissions();
  if (!isAdmin) redirect("/dashboard");
  const t = await getTranslations("dataManagement");

  return (
    <main className="flex-1 overflow-auto bg-stone-50/50 flex flex-col pt-8 relative w-full dark:bg-stone-800/60">
      <div className="max-w-7xl mx-auto px-4 pb-8 sm:px-6 lg:px-8 w-full relative z-10">
        <div className="mb-8 flex flex-col sm:flex-row justify-between items-start sm:items-center">
          <div>
            <h1 className="title">{t("title")}</h1>
            <p className="text-stone-500 mt-2 text-sm sm:text-base max-w-2xl dark:text-stone-400">
              {t("description")}
            </p>
          </div>
        </div>

        <DataImportExport />
      </div>
    </main>
  );
}
