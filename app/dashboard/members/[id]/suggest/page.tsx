import { getTranslations } from "next-intl/server";
import { notFound, redirect } from "next/navigation";
import PageFrame from "@/components/PageFrame";
import SuggestForm from "@/components/proposals/SuggestForm";
import { PROPOSED_COLUMNS, type Values } from "@/lib/proposals/fields";
import { getFamilyPermissions, getScopedDb } from "@/utils/auth/family-access";

export default async function SuggestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { data: person } = await (await getScopedDb()).from("persons").select(["id", "family_id", ...PROPOSED_COLUMNS].join(", ")).eq("id", id).maybeSingle();
  if (!person) notFound();
  // Whoever may edit the record does so at once.
  if ((await getFamilyPermissions(person.family_id)).canEdit) redirect(`/dashboard/members/${id}/edit`);
  const t = await getTranslations("proposals");
  return (
    <PageFrame width="reading" title={t("suggestTitle", { name: person.full_name })} description={t("suggestHint")}>
      <SuggestForm personId={id} person={Object.fromEntries(PROPOSED_COLUMNS.map((column) => [column, person[column] ?? null])) as Values} />
    </PageFrame>
  );
}
