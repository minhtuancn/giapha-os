import { getTranslations } from "next-intl/server";
import Publisher from "@/components/publish/Publisher";
import { loadPublication } from "@/lib/publish/load";
import { getFamilyPermissions } from "@/utils/auth/family-access";

export default async function PublishPage({ searchParams }: { searchParams: Promise<{ person?: string; branch?: string; kind?: string }> }) {
  const [t, { canEdit }, start] = await Promise.all([getTranslations("publish"), getFamilyPermissions(), searchParams]);
  return (
    <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <header>
        <h1 className="title">{t("title")}</h1>
        <p className="mt-1 text-base text-stone-600 dark:text-stone-300">{t("description")}</p>
      </header>
      {canEdit ? <Publisher {...await loadPublication()} start={start} /> : <p className="card-base p-6 text-base">{t("editorsOnly")}</p>}
    </main>
  );
}
