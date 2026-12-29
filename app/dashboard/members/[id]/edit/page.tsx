import { getTranslations } from "next-intl/server";
import MemberForm from "@/components/MemberForm";
import { getFamilyPermissions, getScopedDb } from "@/utils/auth/family-access";
import {ArrowLeft} from "@phosphor-icons/react/ssr"
import Link from "next/link";
import { notFound } from "next/navigation";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function EditMemberPage({ params }: PageProps) {
  const t = await getTranslations("memberDetail.page");
  const { id } = await params;


  const db = await getScopedDb();

  // Fetch Public Data
  const { data: person, error } = await db
    .from("persons")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !person) {
    notFound();
  }

  const { canEdit, isAdmin } = await getFamilyPermissions(person.family_id);
  if (!canEdit) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50 dark:bg-stone-900">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-stone-800 dark:text-stone-100">
            {t("accessDenied")}
          </h1>
          <p className="text-stone-600 mt-2 dark:text-stone-300">
            {t("cannotEdit")}
          </p>
        </div>
      </div>
    );
  }

  // Private details stay with family admins, as on the detail page
  const { data: privateData } = isAdmin
    ? await db
        .from("person_details_private")
        .select("*")
        .eq("person_id", id)
        .maybeSingle()
    : { data: null };

  const initialData = { ...person, ...privateData };

  const { data: branches } = await db
    .from("branches")
    .select("id, name")
    .eq("family_id", person.family_id)
    .order("name", { ascending: true })
    .execute();

  return (
    <div className="flex-1 w-full relative flex flex-col pb-8">
      <div className="w-full relative z-20 py-4 px-4 sm:px-6 lg:px-8 max-w-3xl mx-auto flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href={`/dashboard/members/${id}`}
            className="p-2 -ml-2 text-stone-500 dark:text-stone-400 hover:text-stone-600 hover:bg-stone-100 rounded-full transition-colors dark:hover:text-stone-300 dark:hover:bg-stone-700"
            title={t("backToList")}
          >
            <ArrowLeft weight="bold" className="size-5" />
          </Link>
          <h1 className="title">{t("editTitle")}</h1>
        </div>
      </div>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 relative z-10 w-full flex-1">
        <MemberForm initialData={initialData} isEditing={true} isAdmin={isAdmin} branches={branches ?? []} />
      </main>
    </div>
  );
}
