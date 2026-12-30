import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { getActiveFamilyId } from "@/utils/auth/family-access";
import { getUser } from "@/utils/auth/queries";

/** Opens the tree of the family being viewed; the switcher in the header changes the family. */
export default async function TreePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!(await getUser())) redirect("/login");
  const familyId = await getActiveFamilyId();
  const { data: family } = familyId
    ? await getDb().from("families").select("slug").eq("id", familyId).single()
    : { data: null };
  if (family) {
    // The view and the person asked for go along.
    const query = new URLSearchParams(Object.entries(await searchParams).flatMap(([key, value]) => (typeof value === "string" ? [[key, value]] : [])));
    redirect(`/f/${family.slug}/tree${query.size ? `?${query}` : ""}`);
  }

  const t = await getTranslations("treeIndex");
  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 p-4 sm:p-6 lg:p-8">
      <h1 className="font-serif text-2xl font-bold text-stone-800 dark:text-stone-100">{t("title")}</h1>
      <p className="text-base text-stone-600 dark:text-stone-300">{t("noFamily")}</p>
      <Link href="/families" className="btn-primary min-h-11">
        {t("chooseFamily")}
      </Link>
    </main>
  );
}
