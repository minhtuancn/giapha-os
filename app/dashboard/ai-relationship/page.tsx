import { getDb } from "@/lib/db";
import { getProfile } from "@/utils/auth/queries";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import RelationshipSuggest from "@/components/RelationshipSuggest";

export default async function AIRelationshipPage() {
  const t = await getTranslations("aiRelationship");
  const profile = await getProfile();
  if (profile?.role !== "admin" && profile?.role !== "editor") {
    redirect("/dashboard");
  }

  const db = getDb();
  const { data: persons } = await db
    .from("persons")
    .select("id, full_name, gender, birth_year")
    .eq("family_id", profile?.family_id ?? "")
    .order("birth_year", { ascending: true })
    .limit(1000)
    .execute();

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex items-center gap-3 mb-6">
        <div className="p-2 bg-violet-100 rounded-xl text-violet-700">
          <svg
            className="size-5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 2 0 010 2.828l-7 7a2 2 2 0 01-2.828 0l-7-7A1.99 1.99 0 013 12V7a4 4 0 014-4z"
            />
          </svg>
        </div>
        <div>
          <h1 className="text-2xl font-serif font-bold text-stone-900 dark:text-stone-100">
            {t("title")}
          </h1>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            {t("description")}
          </p>
        </div>
      </div>

      <RelationshipSuggest
        persons={(persons ?? []).map((p: any) => ({
          id: p.id,
          full_name: p.full_name,
          gender: p.gender,
          birth_year: p.birth_year,
        }))}
      />
    </main>
  );
}
