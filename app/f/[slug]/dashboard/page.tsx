import { getFamilyBySlug, getFamilyMembership } from "@/utils/familyAuth";
import FamilyBoard from "@/components/dashboard/FamilyBoard";
import { familyOverview } from "@/lib/dashboard/overview";
import { getReader } from "@/lib/feed/reader";
import { getProfile, getUser } from "@/utils/auth/queries";
import { redirect } from "next/navigation";
import Link from "next/link";
import type { ElementType } from "react";
import {
  CubeTransparent,
  Gear,
  TreeStructure,
  Crown,
  Shield,
  Pencil,
  UserCheck,
} from "@phosphor-icons/react/ssr";
import { getTranslations } from "next-intl/server";
import { FamilyMemberRole } from "@/types";
import AssignSelfToFamily from "@/components/AssignSelfToFamily";
import PlanBanner from "@/components/PlanBanner";
import { getPlanTier } from "@/lib/plan";

import { QuickToolsPanel } from "@/components/families/dashboard/QuickToolsPanel";
import { GravesCard } from "@/components/families/dashboard/GravesCard";
import HeroPanel, { HERO_PRIMARY, HERO_SECONDARY } from "@/components/HeroPanel";
import { FamilyNewsWidget } from "@/components/families/dashboard/FamilyNewsWidget";
import ShareCard from "@/components/ShareCard";

const ROLE_ICONS: Record<FamilyMemberRole, ElementType> = {
  owner: Crown,
  admin: Shield,
  editor: Pencil,
  member: UserCheck,
};

interface Props {
  params: Promise<{ slug: string }>;
}

export default async function FamilyDashboardPage({ params }: Props) {
  const { slug } = await params;
  const user = await getUser();
  if (!user) redirect("/login");

  const [tFam, tDash] = await Promise.all([
    getTranslations("families"),
    getTranslations("dashboardFamily"),
  ]);

  const family = await getFamilyBySlug(slug);
  if (!family) redirect("/families");

  const membership = await getFamilyMembership(user.id, family.id);
  if (!membership) redirect("/families");

  const profile = await getProfile();
  const [overview, planTier, reader] = await Promise.all([familyOverview(family, tDash("ancestorDay")), getPlanTier(family.id), getReader(user.id, profile?.role)]);
  const { total, completeness, eldest } = overview;

  const canEdit =
    membership.role === "owner" ||
    membership.role === "admin" ||
    membership.role === "editor";
  const RoleIcon = ROLE_ICONS[membership.role];
  const roleLabels: Record<FamilyMemberRole, string> = {
    owner: tFam("roleOwner"),
    admin: tFam("roleAdmin"),
    editor: tFam("roleEditor"),
    member: tFam("roleMember"),
  };

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <HeroPanel
        eyebrow={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white">
              <RoleIcon weight="duotone" className="size-4" aria-hidden="true" />
              {roleLabels[membership.role]}
            </span>
            <Link href="/families" className="underline-offset-4 hover:underline">{tDash("familyList")}</Link>
          </span>
        }
        title={family.name}
        description={
          <>
            {family.description && <p className="line-clamp-3 whitespace-pre-wrap">{family.description}</p>}
            {eldest && <p>{tDash("eldest", eldest)}</p>}
          </>
        }
        watermark={<TreeStructure weight="duotone" />}
        aside={
          <div className="w-full rounded-2xl bg-white/10 p-4 lg:w-64">
            <div className="mb-2 flex justify-between text-sm">
              <span>{tDash("dataHealth")}</span>
              <span className="font-bold">{completeness}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-white/20">
              <div className="h-full rounded-full bg-white dark:bg-stone-800" style={{ width: `${completeness}%` }} />
            </div>
          </div>
        }
      >
        <Link href={`/f/${slug}/tree`} className={HERO_PRIMARY}>
          <TreeStructure weight="duotone" className="size-5" aria-hidden="true" />
          {tDash("openTree")}
        </Link>
        <Link href={`/f/${slug}/tree?view=3d`} className={HERO_SECONDARY}>
          <CubeTransparent weight="duotone" className="size-5" aria-hidden="true" />
          {tDash("openTree3d")}
        </Link>
      </HeroPanel>

      <FamilyBoard family={family} overview={overview} reader={reader} only>
        <GravesCard slug={slug} familyId={family.id} />
      </FamilyBoard>

      <PlanBanner tier={planTier} memberCount={total} memberMax={50} familyId={family.id} />

      <QuickToolsPanel />

      <FamilyNewsWidget slug={slug} familyId={family.id} canEdit={canEdit} />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <AssignSelfToFamily familyId={family.id} familyName={family.name} familySlug={slug} />
        <ShareCard
          url={`/f/${slug}/tree`}
          name={tDash("shareName", { name: family.name })}
          privateLink={!family.is_public}
        />
      </div>

      {membership.role === "owner" && (
        <Link
          href={`/f/${slug}/settings/delete`}
          className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-stone-500 hover:text-rose-600 dark:text-stone-400 dark:hover:text-rose-400"
        >
          <Gear weight="duotone" className="size-5" aria-hidden="true" />
          {tDash("manage")}
        </Link>
      )}
    </main>
  );
}
