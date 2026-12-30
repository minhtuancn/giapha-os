import PageFrame from "@/components/PageFrame";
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
    <PageFrame width="reading" title={t("title")} description={t("noFamily")}>
      <Link href="/families" className="btn-primary min-h-11">
        {t("chooseFamily")}
      </Link>
    </PageFrame>
  );
}
