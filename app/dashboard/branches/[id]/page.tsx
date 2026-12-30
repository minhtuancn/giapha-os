import { ArrowLeft, TelegramLogo, TreeStructure } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import BranchMembers from "@/components/branches/BranchMembers";
import PageFrame, { PageSection } from "@/components/PageFrame";
import { readBranches } from "@/lib/branches/server";
import { getDb } from "@/lib/db";
import { getFamilyPermissions, getScopedDb } from "@/utils/auth/family-access";

export default async function BranchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { data: found } = await (await getScopedDb()).from("branches").select("id, family_id").eq("id", id).maybeSingle();
  if (!found) notFound();
  const [t, { canEdit, isAdmin }, { branches, people }] = await Promise.all([
    getTranslations("branches"), getFamilyPermissions(found.family_id), readBranches(getDb(found.family_id)),
  ]);
  const branch = branches.find((one) => one.id === id);
  if (!branch) notFound();

  const members = people.filter(({ branch_id }) => branch_id === id).map(({ id: person, full_name, birth_year, generation }) => ({ id: person, full_name, birth_year, generation }));
  const numbers = [...new Set(members.map(({ generation }) => generation ?? null))].sort((a, b) => (a ?? 999) - (b ?? 999));
  const generations = numbers.map((generation) => ({
    generation,
    members: members.filter((person) => (person.generation ?? null) === generation).sort((a, b) => (a.birth_year ?? 9999) - (b.birth_year ?? 9999)),
  }));
  const names = new Map(branches.map((one) => [one.id, one.name]));
  const facts = [
    { label: t("membersLabel"), value: branch.members },
    { label: t("livingLabel"), value: branch.living },
    { label: t("generationsLabel"), value: numbers.filter(Boolean).length },
  ];

  return (
    <PageFrame
      width="list"
      title={branch.name}
      description={branch.description}
      actions={<>
        <Link href="/dashboard/branches" className="btn min-h-11"><ArrowLeft weight="bold" className="size-5" aria-hidden="true" />{t("all")}</Link>
        {branch.root_person_id && <Link href={`/dashboard/tree?rootId=${branch.root_person_id}`} className="btn min-h-11"><TreeStructure weight="duotone" className="size-5" aria-hidden="true" />{t("seeTree")}</Link>}
        {isAdmin && <Link href={`/dashboard/settings/branches/${id}/bot`} className="btn min-h-11"><TelegramLogo weight="duotone" className="size-5" aria-hidden="true" />{t("configureBot")}</Link>}
      </>}
    >
      <dl className="grid grid-cols-3 gap-3">
        {facts.map(({ label, value }) => (
          <div key={label} className="card-base flex flex-col-reverse p-4">
            <dt className="text-base text-stone-600 dark:text-stone-300">{label}</dt>
            <dd className="text-2xl font-bold text-stone-900 dark:text-stone-100">{value}</dd>
          </div>
        ))}
      </dl>
      {branch.rootName && (
        <p className="text-base text-stone-700 dark:text-stone-200">
          {t("rootPerson")}: <Link href={`/dashboard/members/${branch.root_person_id}`} className="inline-flex min-h-11 items-center font-semibold text-teal-700 hover:underline dark:text-teal-300">{branch.rootName}</Link>
        </p>
      )}
      <PageSection title={t("membersLabel")}>
        <BranchMembers
          branchId={id}
          generations={generations}
          others={canEdit ? people.filter(({ branch_id }) => branch_id !== id).map((person) => ({ id: person.id, full_name: person.full_name, birth_year: person.birth_year, branch: names.get(person.branch_id ?? "") ?? null })) : null}
        />
      </PageSection>
    </PageFrame>
  );
}
