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
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
      <h1 className="title">{t("title")}</h1>
      <p className="mt-2 max-w-2xl text-base text-stone-600 dark:text-stone-300">
        {canEdit ? t("description") : t("editorsOnly")}
      </p>
      {canEdit && (
        <LinkRelatives
          persons={(persons?.data ?? []) as LinkPerson[]}
          initialLinks={(links?.data ?? []) as Link[]}
          initialPersonId={typeof person === "string" ? person : undefined}
        />
      )}
    </main>
  );
}
