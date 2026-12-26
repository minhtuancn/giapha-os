import { getTranslations } from "next-intl/server";
import DeleteMemberButton from "@/components/DeleteMemberButton";
import MemberDetailContent from "@/components/MemberDetailContent";
import { getDistinctCemeteryNames } from "@/app/dashboard/members/[id]/grave/actions";
import { getFamilyPermissions, getScopedDb } from "@/utils/auth/family-access";
import {UserPlus} from "@phosphor-icons/react/ssr"
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  DetailHeader,
  DetailBreadcrumb,
} from "@/components/detail";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function MemberDetailPage({ params }: PageProps) {
  const t = await getTranslations("memberDetail.page");
  const { id } = await params;

  const db = await getScopedDb();

  // Fetch Person Public Data (include family_id for family-scoped links)
  const { data: person, error } = await db
    .from("persons")
    .select("*, family_id")
    .eq("id", id)
    .single();

  if (error || !person) {
    notFound();
  }

  const { canEdit, isAdmin } = await getFamilyPermissions(person.family_id);

  // Look up family slug for family-scoped navigation
  let familySlug: string | null = null;
  if (person.family_id) {
    const { data: family } = await db
      .from("families")
      .select("slug")
      .eq("id", person.family_id)
      .single();
    if (family) {
      familySlug = family.slug;
    }
  }

  // Fetch Private Data if Admin
  let privateData = null;
  if (isAdmin) {
    const { data } = await db
      .from("person_details_private")
      .select("*")
      .eq("person_id", id)
      .single();
    privateData = data;
  }

  // Always fetch grave record (supports sinh phần for living persons)
  const { data: graveData } = await db
    .from("grave_records")
    .select("*")
    .eq("person_id", id)
    .maybeSingle();
  const graveRecord = graveData;
  const _isDeceased = person.is_deceased;

  // Fetch persons list for caretaker/branch_head selects (editor+ only)
  let persons: Array<{ id: string; full_name: string }> = [];
  let cemeteryNames: string[] = [];
  if (canEdit) {
    const [personsResult, names] = await Promise.all([
      db
        .from("persons")
        .select("id, full_name")
        .eq("family_id", person.family_id)
        .order("full_name")
        .execute(),
      getDistinctCemeteryNames(),
    ]);
    persons = personsResult.data ?? [];
    cemeteryNames = names;
  }

  // Fetch relationships for the family suggestions (parents/siblings/children)
  const { data: relationshipsData } = await db
    .from("relationships")
    .select("id, type, person_a, person_b")
    .or(`person_a.eq.${id},person_b.eq.${id}`)
    .execute();
  const relationships = (relationshipsData ?? []) as Array<{
    id?: string;
    type?: string;
    person_a: string;
    person_b: string;
  }>;

  const breadcrumbItems = [
    { label: t("members"), href: "/dashboard/members" },
    { label: person.full_name },
  ];

  return (
    <div className="w-full max-w-5xl mx-auto py-8 px-4 sm:px-6">
      <DetailBreadcrumb items={breadcrumbItems} />

      <DetailHeader
        title={person.full_name}
        subtitle={person.other_names ? t("otherNames", { names: person.other_names }) : undefined}
        canEdit={canEdit}
        editHref={`/dashboard/members/${id}/edit`}
        backHref="/dashboard/members"
        badge={
          <div className="flex gap-2 flex-wrap">
            {person.is_deceased && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-medium border bg-stone-100 text-stone-700 border-stone-200">
                {t("deceased")}
              </span>
            )}
            {person.is_in_law && (
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                person.gender === "female"
                  ? "bg-rose-50 text-rose-700 border-rose-200"
                  : "bg-sky-50 text-sky-700 border-sky-200"
              }`}>
                {person.gender === "female" ? t("daughterInLaw") : t("sonInLaw")}
              </span>
            )}
            {person.birth_order != null && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-medium border bg-amber-50 text-amber-700 border-amber-200">
                {person.birth_order === 1 ? t("firstborn") : t("birthOrder", { order: person.birth_order })}
              </span>
            )}
            {person.generation != null && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-medium border bg-emerald-50 text-emerald-700 border-emerald-200">
                {t("generation", { generation: person.generation })}
              </span>
            )}
          </div>
        }
        actions={
          canEdit ? (
            <>
              <Link
                href={`/dashboard/members/new?parent=${id}${familySlug ? `&family=${familySlug}` : ""}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 text-amber-700 border border-amber-200 rounded-md hover:bg-amber-100 font-medium text-sm transition-colors shadow-xs"
                title={t("addChildTitle")}
              >
                <UserPlus weight="duotone" className="size-4" />
                <span className="hidden sm:inline">{t("addChild")}</span>
              </Link>
              <DeleteMemberButton memberId={id} />
            </>
          ) : undefined
        }
      />

      <MemberDetailContent
        person={person}
        privateData={privateData}
        isAdmin={isAdmin}
        role={isAdmin ? "admin" : canEdit ? "editor" : "member"}
        canEdit={canEdit}
        graveRecord={graveRecord}
        persons={persons}
        relationships={relationships}
        cemeteryNames={cemeteryNames}
      />
    </div>
  );
}
