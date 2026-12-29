import MemberForm from "@/components/MemberForm";
import { getDb } from "@/lib/db";
import {
  getUserFamilies,
  hasMinRole,
  resolveFamilyForUser,
} from "@/utils/familyAuth";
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
  const { parent: parentId, family: requestedFamily } = await searchParams;

  // Resolve family only from memberships loaded for the signed-in user.
  const families = profile ? await getUserFamilies(profile.id) : [];
  const selectedFamily = resolveFamilyForUser(families, requestedFamily);

  if (!selectedFamily) {
    return (
      <div className="flex min-h-[60vh] flex-1 items-center justify-center px-4 py-12">
        <div
          role="status"
          className="w-full max-w-md rounded-2xl border border-amber-200 bg-white p-6 text-center shadow-sm dark:border-amber-800 dark:bg-stone-800"
        >
          <h1 className="text-2xl font-bold text-stone-800 dark:text-stone-100">
            {tWorkflow("familyContextRequiredTitle")}
          </h1>
          <p className="mt-2 text-stone-600 dark:text-stone-300">
            {tWorkflow("familyContextRequired")}
          </p>
          <Link
            href="/dashboard"
            className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-700"
          >
            {tWorkflow("chooseFamily")}
          </Link>
        </div>
      </div>
    );
  }

  const canEdit =
    hasMinRole(selectedFamily.my_role, "editor");
  const isAdmin =
    selectedFamily.my_role === "owner" ||
    selectedFamily.my_role === "admin";

  if (!canEdit) {
    return (
      <div className="flex min-h-[60vh] flex-1 items-center justify-center px-4 py-12">
        <div
          role="alert"
          className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-sm dark:border-rose-800 dark:bg-stone-800"
        >
          <h1 className="text-2xl font-bold text-stone-800 dark:text-stone-100">
            {tWorkflow("accessDeniedTitle")}
          </h1>
          <p className="mt-2 text-stone-600 dark:text-stone-300">
            {tWorkflow("addMemberPermissionDenied")}
          </p>
        </div>
      </div>
    );
  }

  const familyId = selectedFamily.id;
  const db = getDb(familyId);
  const [{ data: branches }, parentResult] = await Promise.all([
    db.from("branches").select("id, name").order("name", { ascending: true }).execute(),
    parentId
      ? db.from("persons").select("id, full_name, birth_year, generation").eq("id", parentId).single()
      : Promise.resolve({ data: null }),
  ]);

  const parentPerson = parentResult?.data;
  const validatedParentId = parentPerson?.id;
  const initialData = parentPerson?.generation != null
    ? { generation: parentPerson.generation + 1 }
    : undefined;

  const familyParam = encodeURIComponent(selectedFamily.slug || selectedFamily.id);
  const memberListHref = `/dashboard/members?family=${familyParam}`;
  const backHref = validatedParentId
    ? `/dashboard/members/${encodeURIComponent(validatedParentId)}?family=${familyParam}`
    : memberListHref;

  return (
    <div className="flex-1 w-full relative flex flex-col pb-8">
      <div className="w-full relative z-20 py-4 px-4 sm:px-6 lg:px-8 max-w-3xl mx-auto flex items-center justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href={backHref}
            className="p-2 -ml-2 shrink-0 text-stone-500 dark:text-stone-400 hover:text-stone-600 hover:bg-stone-100 rounded-full transition-colors dark:hover:text-stone-300 dark:hover:bg-stone-700"
            aria-label={tActions("back")}
            title={tActions("back")}
          >
            <ArrowLeft weight="bold" className="size-5" />
          </Link>
          <div className="min-w-0">
            <h1 className="title">{tMembers("addMemberPageTitle")}</h1>
            {parentPerson && (
              <p className="mt-0.5 truncate text-sm text-stone-500 dark:text-stone-400">
                {tMembers("childOf")}{" "}
                <span className="font-semibold text-stone-700 dark:text-stone-200">{parentPerson.full_name}</span>
                {parentPerson.generation != null && (
                  <span className="ml-1 text-emerald-600 dark:text-emerald-400">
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
          className="ml-3 shrink-0 px-4 py-2 bg-stone-100/80 text-stone-700 rounded-lg hover:bg-stone-200 hover:text-stone-900 font-medium text-sm transition-all shadow-sm dark:bg-stone-700/80 dark:text-stone-200 dark:hover:bg-stone-600 dark:hover:text-stone-100"
        >
          {tWorkflow("cancel")}
        </Link>
      </div>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 relative z-10 w-full flex-1">
        <MemberForm
          key={familyId}
          isAdmin={isAdmin}
          branches={branches ?? []}
          initialData={initialData as Parameters<typeof MemberForm>[0]["initialData"]}
          familyId={familyId}
          parent={parentPerson ?? undefined}
        />
      </main>
    </div>
  );
}
