import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import FamilyInfoForm from "@/components/families/FamilyInfoForm";
import { getDb } from "@/lib/db";
import { getActiveFamilyId, getFamilyPermissions } from "@/utils/auth/family-access";

/** Edits the family being viewed, or the one in the address. */
export default async function EditFamilyPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const id = (await searchParams).id ?? (await getActiveFamilyId());
  if (!id || !(await getFamilyPermissions(id)).isAdmin) redirect("/dashboard/families");
  const [t, { data: family }] = await Promise.all([
    getTranslations("familyDetail"),
    getDb([id]).from("families").select("name, description, kinship_region, gio_to_name, gio_to_lunar_day, gio_to_lunar_month").eq("id", id).maybeSingle(),
  ]);
  if (!family) notFound();
  return (
    <main className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <h1 className="title">{t("editTitle")}</h1>
      <FamilyInfoForm key={id} id={id} initial={{ ...family, description: family.description ?? "" }} />
    </main>
  );
}
