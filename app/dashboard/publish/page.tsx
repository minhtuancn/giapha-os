import PageFrame from "@/components/PageFrame";
import { getTranslations } from "next-intl/server";
import Publisher from "@/components/publish/Publisher";
import { loadPublication } from "@/lib/publish/load";
import { getFamilyPermissions } from "@/utils/auth/family-access";

export default async function PublishPage({ searchParams }: { searchParams: Promise<{ person?: string; branch?: string; kind?: string }> }) {
  const [t, { canEdit }, start] = await Promise.all([getTranslations("publish"), getFamilyPermissions(), searchParams]);
  return (
    <PageFrame title={t("title")} description={t("description")}>
      {canEdit ? <Publisher {...await loadPublication()} start={start} /> : <p className="card-base p-6 text-base">{t("editorsOnly")}</p>}
    </PageFrame>
  );
}
