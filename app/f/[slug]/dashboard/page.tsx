import { getDb } from "@/lib/db";
import { getFamilyBySlug, getFamilyMembership } from "@/utils/familyAuth";
import { getUser } from "@/utils/auth/queries";
import { computeEvents } from "@/utils/eventHelpers";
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
import { Lunar, Solar } from "lunar-javascript";
import AssignSelfToFamily from "@/components/AssignSelfToFamily";
import PlanBanner from "@/components/PlanBanner";
import { getPlanTier } from "@/lib/plan";

import { FamilyStatsRow } from "@/components/families/dashboard/FamilyStatsRow";
import { QuickToolsPanel } from "@/components/families/dashboard/QuickToolsPanel";
import { UpcomingEventsWidget } from "@/components/families/dashboard/UpcomingEventsWidget";
import { RecentActivitiesWidget } from "@/components/families/dashboard/RecentActivitiesWidget";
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

  // Parallel fetch: family members and custom events
  const db = getDb(family.id);
  const [personsRes, customEventsRes, relationshipsRes] = await Promise.all([
    db
      .from("persons")
      .select(
        "id, full_name, gender, is_deceased, birth_year, birth_month, birth_day, death_year, death_month, death_day, lunar_death_year, lunar_death_month, lunar_death_day, lunar_death_is_leap_month, generation, avatar_url, created_at, updated_at"
      )
      .eq("family_id", family.id)
      .execute(),
    db
      .from("custom_events")
      .select("id, name, content, event_date, location, created_by")
      .execute(),
    db
      .from("relationships")
      .select("id, person_a, person_b, type")
      .eq("family_id", family.id)
      .execute(),
  ]);

  const persons = (personsRes.data ?? []) as any[];
  const customEvents = (customEventsRes.data ?? []) as any[];
  const relationships = (relationshipsRes.data ?? []) as any[];

  // Calculate stats
  const totalMembers = persons.length;
  const planTier = await getPlanTier(family.id);
  const maleCount = persons.filter((p) => p.gender === "male").length;
  const femaleCount = persons.filter((p) => p.gender === "female").length;
  const deceasedCount = persons.filter((p) => Boolean(p.is_deceased)).length;
  const declaredGenerations = new Set(
    persons.map((p) => p.generation).filter(Boolean)
  ).size;
  // Fallback: derive generation depth from parent-child relationships when
  // members have no explicit generation field assigned.
  const generationsCount = (() => {
    if (declaredGenerations > 0) return declaredGenerations;
    const isParentLink = (rel: { type: string }) =>
      ["biological_child", "adopted_child", "parent_child"].includes(rel.type);
    const childrenOf = new Map<string, string[]>();
    for (const rel of relationships) {
      if (isParentLink(rel)) {
        const parent = rel.person_a;
        const child = rel.person_b;
        if (!childrenOf.has(parent)) childrenOf.set(parent, []);
        childrenOf.get(parent)!.push(child);
      }
    }
    const personIds = new Set(persons.map((p) => p.id));
    const depth = new Map<string, number>();
    const roots = persons.filter((p) => {
      // a root has no parent edge pointing to it
      const hasParent = relationships.some(
        (r) => isParentLink(r) && r.person_b === p.id,
      );
      return !hasParent;
    });
    const stack = roots.map((p) => [p.id, 1] as [string, number]);
    while (stack.length) {
      const [id, d] = stack.pop()!;
      if (!personIds.has(id)) continue;
      if ((depth.get(id) ?? 0) >= d) continue;
      depth.set(id, d);
      for (const child of childrenOf.get(id) ?? []) {
        if (personIds.has(child)) stack.push([child, d + 1]);
      }
    }
    return Math.max(0, ...depth.values());
  })();

  // Calculate Data Health
  const withBirthYear = persons.filter((p) => Boolean(p.birth_year)).length;
  const withGender = persons.filter((p) => Boolean(p.gender)).length;
  const withAvatar = persons.filter((p) => Boolean(p.avatar_url)).length;
  const dataHealthPercent =
    totalMembers > 0
      ? Math.round(
          ((withBirthYear + withGender + withAvatar) / (totalMembers * 3)) * 100
        )
      : 100;

  // Compute Upcoming Events (< 30 days). computeEvents already includes
  // death anniversaries (giỗ) via lunar-javascript with proper ESM/CJS
  // normalization — no duplicate manual computation (was pushing giỗ twice).
  const allEvents = computeEvents(persons, customEvents);
  const upcomingEvents = allEvents
    .filter((e) => e.daysUntil >= 0 && e.daysUntil <= 30)
    .slice(0, 5)
    .map((e, idx) => ({
      id: `${e.personId ?? "custom"}-${e.type}-${idx}`,
      personId: e.personId,
      name: e.personName,
      dateStr: e.eventDateLabel,
      type: e.type,
      daysUntil: e.daysUntil,
    }));

  // Giỗ tổ (clan ancestor day) — stored on the family row, default 12th of 1st lunar month.
  const gioToNext = (() => {
    try {
      const gMonth = family.gio_to_lunar_month ?? 1;
      const gDay = family.gio_to_lunar_day ?? 12;
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const todaySolar = Solar.fromYmd(
        today.getFullYear(), today.getMonth() + 1, today.getDate(),
      );
      const curLunarYear = todaySolar.getLunar().getYear();
      for (let off = 0; off <= 2; off++) {
        try {
          const l = Lunar.fromYmd(curLunarYear + off, gMonth, gDay);
          const s = l.getSolar();
          const candidate = new Date(s.getYear(), s.getMonth() - 1, s.getDay());
          if (candidate >= today) {
            const daysUntil = Math.round((candidate.getTime() - today.getTime()) / 86400000);
            return {
              id: "gio-to",
              personId: null,
              name: family.gio_to_name || tDash("ancestorDay"),
              dateStr: `${String(gDay).padStart(2, "0")}/${String(gMonth).padStart(2, "0")} ÂL`,
              type: "death_anniversary" as const,
              daysUntil,
            };
          }
        } catch { /* try next lunar year */ }
      }
    } catch { /* fall through */ }
    return null;
  })();
  if (gioToNext && gioToNext.daysUntil >= 0 && gioToNext.daysUntil <= 30) {
    upcomingEvents.push(gioToNext);
    upcomingEvents.sort((x, y) => x.daysUntil - y.daysUntil);
  }

  // Compute Recent Activities (latest 5 modified/created members)
  const recentActivities = [...persons]
    .sort(
      (a, b) =>
        new Date(b.updated_at || b.created_at || 0).getTime() -
        new Date(a.updated_at || a.created_at || 0).getTime()
    )
    .slice(0, 5)
    .map((p) => ({
      id: p.id,
      fullName: p.full_name,
      updatedAt: p.updated_at || p.created_at || new Date().toISOString(),
    }));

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

  const eldest = persons
    .filter((person) => person.birth_year)
    .sort((a, b) => a.birth_year - b.birth_year)[0];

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
            {eldest && <p>{tDash("eldest", { name: eldest.full_name, year: eldest.birth_year })}</p>}
          </>
        }
        watermark={<TreeStructure weight="duotone" />}
        aside={
          <div className="w-full rounded-2xl bg-white/10 p-4 lg:w-64">
            <div className="mb-2 flex justify-between text-sm">
              <span>{tDash("dataHealth")}</span>
              <span className="font-bold">{dataHealthPercent}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-white/20">
              <div className="h-full rounded-full bg-white dark:bg-stone-800" style={{ width: `${dataHealthPercent}%` }} />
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

      <FamilyStatsRow
        totalMembers={totalMembers}
        generationsCount={generationsCount}
        maleCount={maleCount}
        femaleCount={femaleCount}
        deceasedCount={deceasedCount}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <UpcomingEventsWidget slug={slug} events={upcomingEvents} />
        <GravesCard slug={slug} familyId={family.id} />
      </div>

      <PlanBanner tier={planTier} memberCount={totalMembers} memberMax={50} familyId={family.id} />

      <QuickToolsPanel />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <FamilyNewsWidget slug={slug} familyId={family.id} canEdit={canEdit} />
        <RecentActivitiesWidget activities={recentActivities} />
      </div>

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
