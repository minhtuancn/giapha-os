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
  searchParams: Promise<{ prepareGrave?: string }>;
}

export default async function MemberDetailPage({ params, searchParams }: PageProps) {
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
              <span className="px-2.5 py-0.5 rounded-full text-xs font-medium border bg-stone-100 text-stone-700 border-stone-200 dark:bg-stone-700 dark:text-stone-200 dark:border-stone-700">
                {t("deceased")}
              </span>
            )}
            {person.is_in_law && (
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                person.gender === "female"
                  ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800"
                  : "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-900/30 dark:text-sky-300 dark:border-sky-800"
              }`}>
                {person.gender === "female" ? t("daughterInLaw") : t("sonInLaw")}
              </span>
            )}
            {person.birth_order != null && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-medium border bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800">
                {person.birth_order === 1 ? t("firstborn") : t("birthOrder", { order: person.birth_order })}
              </span>
            )}
            {person.generation != null && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-medium border bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800">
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
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 text-amber-700 border border-amber-200 rounded-md hover:bg-teal-100 font-medium text-sm transition-colors shadow-xs dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800 dark:hover:bg-teal-900/40"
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
        prepareGrave={canEdit && (await searchParams).prepareGrave === "1"}
        persons={persons}
        relationships={relationships}
        cemeteryNames={cemeteryNames}
      />
    </div>
  );
}
