import PageFrame from "@/components/PageFrame";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import LinkRelatives from "@/components/relatives/LinkRelatives";
import type { Link, LinkPerson } from "@/lib/kinship/links";
import { getActiveFamilyDb, getFamilyPermissions } from "@/utils/auth/family-access";
import { getUser } from "@/utils/auth/queries";

export default async function LinkRelativesPage({
  searchParams,
}: {
  searchParams: Promise<{ person?: string | string[] }>;
}) {
  if (!(await getUser())) redirect("/login");
  const t = await getTranslations("linkRelatives");
  const { person } = await searchParams;
  const [db, { canEdit }] = await Promise.all([getActiveFamilyDb(), getFamilyPermissions()]);

  const [persons, links] = canEdit
    ? await Promise.all([
        db.from("persons").select("id, full_name, gender, birth_year, death_year").order("birth_year").execute(),
        db.from("relationships").select("id, type, person_a, person_b, marriage_order").execute(),
      ])
    : [null, null];
  const failure = persons?.error ?? links?.error;
  if (failure) throw failure;

  return (
    <PageFrame title={t("title")} description={canEdit ? t("description") : t("editorsOnly")}>
      {canEdit && (
        <LinkRelatives
          persons={(persons?.data ?? []) as LinkPerson[]}
          initialLinks={(links?.data ?? []) as Link[]}
          initialPersonId={typeof person === "string" ? person : undefined}
        />
      )}
    </PageFrame>
  );
}
