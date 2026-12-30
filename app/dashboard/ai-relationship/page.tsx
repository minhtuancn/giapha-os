import PageFrame from "@/components/PageFrame";
import { getActiveFamilyDb, getFamilyPermissions } from "@/utils/auth/family-access";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import RelationshipSuggest from "@/components/RelationshipSuggest";

export default async function AIRelationshipPage() {
  const t = await getTranslations("aiRelationship");
  const { canEdit } = await getFamilyPermissions();
  if (!canEdit) {
    redirect("/dashboard");
  }

  const db = await getActiveFamilyDb();
  const { data: persons } = await db
    .from("persons")
    .select("id, full_name, gender, birth_year")
    .order("birth_year", { ascending: true })
    .limit(1000)
    .execute();

  return (
    <PageFrame width="reading" title={t("title")} description={t("description")}>

      <RelationshipSuggest
        persons={(persons ?? []).map((p: any) => ({
          id: p.id,
          full_name: p.full_name,
          gender: p.gender,
          birth_year: p.birth_year,
        }))}
      />
    </PageFrame>
  );
}
