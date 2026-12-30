import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import BranchBoard from "@/components/branches/BranchBoard";
import PageFrame from "@/components/PageFrame";
import { readBranches } from "@/lib/branches/server";
import { getPublicShare } from "@/lib/family/public-share";
import { getActiveFamilyDb, getActiveFamilyId, getFamilyPermissions } from "@/utils/auth/family-access";

export default async function BranchesPage() {
  const familyId = await getActiveFamilyId();
  if (!familyId) redirect("/families");
  const [t, { canEdit }, { branches, without, people }, share] = await Promise.all([
    getTranslations("branches"), getFamilyPermissions(), getActiveFamilyDb().then(readBranches), getPublicShare(familyId),
  ]);
  return (
    <PageFrame width="list" title={t("title")} description={t("description")}>
      <BranchBoard
        branches={branches}
        without={without}
        people={canEdit ? people.map(({ id, full_name, birth_year }) => ({ id, full_name, birth_year })) : []}
        canEdit={canEdit}
        shareToken={canEdit && share.enabled ? share.token : null}
      />
    </PageFrame>
  );
}
