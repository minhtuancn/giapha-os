import { getPublicShare } from "@/lib/family/public-share";
import { getActiveFamilyDb, getActiveFamilyId, getFamilyPermissions } from "@/utils/auth/family-access";
import {GitBranch} from "@phosphor-icons/react/ssr"
import { redirect } from "next/navigation";
import BranchManager from "@/components/BranchManager";
import { getTranslations } from "next-intl/server";

export default async function BranchesSettingsPage() {
  const t = await getTranslations("branches");
  const { isAdmin } = await getFamilyPermissions();
  if (!isAdmin) redirect("/dashboard");

  const db = await getActiveFamilyDb();

  const { data: branches } = await db
    .from("branches")
    .select("id, name, description, root_person_id, color, icon")
    .order("created_at", { ascending: true })
    .execute();

  const { data: persons } = await db
    .from("persons")
    .select("id, full_name, birth_year")
    .order("full_name", { ascending: true })
    .execute();

  // Public-share settings so each branch card can generate a QR pointing to
  // the public tree filtered to that branch (?branchId=...).
  const share = await getPublicShare((await getActiveFamilyId())!);

  return (
    <div className="max-w-3xl mx-auto space-y-6 px-4 sm:px-6 py-8">
      <div className="flex items-center gap-3">
        <GitBranch weight="duotone" className="size-6 text-amber-600 dark:text-amber-400" />
        <div>
          <h1 className="text-2xl font-serif font-bold text-stone-900 dark:text-stone-100">{t("title")}</h1>
          <p className="text-sm text-stone-500 mt-0.5 dark:text-stone-400">
            {t("description")}
          </p>
        </div>
      </div>

      <BranchManager
        initialBranches={branches ?? []}
        persons={persons ?? []}
        publicShareEnabled={share.enabled}
        publicShareToken={share.token}
      />
    </div>
  );
}
