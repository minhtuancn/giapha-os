import SampleFamilyCard from "@/components/home/SampleFamilyCard";
import { getPublicFamilies } from "@/lib/family/public-tree";
import { Tree } from "@phosphor-icons/react/dist/ssr";
import { getTranslations } from "next-intl/server";

export default async function PublicFamiliesPage() {
  const t = await getTranslations("publicTree");
  const families = await getPublicFamilies();

  return (
    <div className="min-h-screen bg-stone-50 dark:bg-stone-900 py-12">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="mb-10">
          <div className="inline-flex items-center justify-center size-16 rounded-2xl bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400 mb-6">
            <Tree weight="duotone" className="size-8" />
          </div>
          <h1 className="font-serif text-3xl font-bold text-stone-900 dark:text-stone-100 sm:text-4xl">
            {t("title")}
          </h1>
          <p className="mt-4 text-lg text-stone-500 dark:text-stone-400 max-w-2xl">
            {t("description")}
          </p>
        </div>

        {families.length > 0 ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {families.map(f => (
              <SampleFamilyCard 
                key={f.id} 
                slug={f.slug} 
                name={f.name} 
                desc={f.description ?? ""} 
              />
            ))}
          </div>
        ) : (
          <div className="bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-2xl p-12 text-center">
            <Tree weight="duotone" className="size-12 text-stone-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-stone-900 dark:text-stone-100">{t("emptyTitle")}</h3>
            <p className="text-stone-500 mt-2 dark:text-stone-400">{t("emptyDescription")}</p>
          </div>
        )}
      </div>
    </div>
  );
}
