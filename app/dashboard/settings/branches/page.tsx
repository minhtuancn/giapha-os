import PageFrame from "@/components/PageFrame";
import { getPublicShare } from "@/lib/family/public-share";
import { getActiveFamilyDb, getActiveFamilyId, getFamilyPermissions } from "@/utils/auth/family-access";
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
    <PageFrame width="reading" title={t("title")} description={t("description")}>

      <BranchManager
        initialBranches={branches ?? []}
        persons={persons ?? []}
        publicShareEnabled={share.enabled}
        publicShareToken={share.token}
      />
    </PageFrame>
  );
}
