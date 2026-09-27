import MemberForm from "@/components/MemberForm";
import { getDb } from "@/lib/db";
import { getFamilyBySlug } from "@/utils/familyAuth";
import { getProfile } from "@/utils/auth/queries";
import { ArrowLeft } from "@phosphor-icons/react/ssr";
import { getTranslations } from "next-intl/server";
import Link from "next/link";

export default async function NewMemberPage({
  searchParams,
}: {
  searchParams: Promise<{ parent?: string; family?: string }>;
}) {
  const tMembers = await getTranslations("members");
  const tWorkflow = await getTranslations("dashboardWorkflow");
  const tActions = await getTranslations("actions");
  const profile = await getProfile();

  const isAdmin = profile?.role === "admin";
  const canEdit = profile?.role === "admin" || profile?.role === "editor";

  if (!canEdit) {
    return (
      <div className="flex min-h-[60vh] flex-1 items-center justify-center px-4 py-12">
        <div
          role="alert"
          className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-sm"
        >
          <h1 className="text-2xl font-bold text-stone-800">
            {tWorkflow("accessDeniedTitle")}
          </h1>
          <p className="mt-2 text-stone-600">
            {tWorkflow("addMemberPermissionDenied")}
          </p>
        </div>
      </div>
    );
  }

  const { parent: parentId, family: familySlug } = await searchParams;

  // Resolve family slug/UUID to database UUID
  let familyId: string | undefined;
  if (familySlug) {
    // Check if family param is already a UUID
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (uuidRegex.test(familySlug)) {
      familyId = familySlug;
    } else {
      // It's a slug — look up the family
      const family = await getFamilyBySlug(familySlug);
      if (family) {
        familyId = family.id;
      }
    }
  }

  const db = getDb(familyId);
  const [{ data: branches }, parentResult] = await Promise.all([
    db.from("branches").select("id, name").order("name", { ascending: true }).execute(),
    parentId
      ? db.from("persons").select("id, full_name, generation").eq("id", parentId).single()
      : Promise.resolve({ data: null }),
  ]);

  const parentPerson = parentResult?.data;
  const initialData = parentPerson?.generation != null
    ? { generation: parentPerson.generation + 1 }
    : undefined;

  const backHref = parentId
    ? familySlug
      ? `/dashboard/members/${parentId}?family=${familySlug}`
      : `/dashboard/members/${parentId}`
    : familySlug
      ? `/dashboard/members?family=${familySlug}`
      : "/dashboard/members";

  return (
    <div className="flex-1 w-full relative flex flex-col pb-8">
      <div className="w-full relative z-20 py-4 px-4 sm:px-6 lg:px-8 max-w-3xl mx-auto flex items-center justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href={backHref}
            className="p-2 -ml-2 shrink-0 text-stone-400 hover:text-stone-600 hover:bg-stone-100 rounded-full transition-colors"
            aria-label={tActions("back")}
            title={tActions("back")}
          >
            <ArrowLeft weight="duotone" className="size-5" />
          </Link>
          <div className="min-w-0">
            <h1 className="title">{tMembers("addMemberPageTitle")}</h1>
            {parentPerson && (
              <p className="mt-0.5 truncate text-sm text-stone-500">
                {tMembers("childOf")}{" "}
                <span className="font-semibold text-stone-700">{parentPerson.full_name}</span>
                {parentPerson.generation != null && (
                  <span className="ml-1 text-emerald-600">
                    {tMembers("generationTransition", {
                      from: parentPerson.generation,
                      to: parentPerson.generation + 1,
                    })}
                  </span>
                )}
              </p>
            )}
          </div>
        </div>
        <Link
          href={backHref}
          className="ml-3 shrink-0 px-4 py-2 bg-stone-100/80 text-stone-700 rounded-lg hover:bg-stone-200 hover:text-stone-900 font-medium text-sm transition-all shadow-sm"
        >
          {tWorkflow("cancel")}
        </Link>
      </div>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 relative z-10 w-full flex-1">
        <MemberForm
          isAdmin={isAdmin}
          branches={branches ?? []}
          initialData={initialData as Parameters<typeof MemberForm>[0]["initialData"]}
          familyId={familyId}
          parentId={parentId}
        />
      </main>
    </div>
  );
}
