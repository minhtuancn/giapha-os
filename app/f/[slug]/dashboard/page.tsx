import { getDb } from "@/lib/db";
import { getFamilyBySlug, getFamilyMembership } from "@/utils/familyAuth";
import { getUser } from "@/utils/auth/queries";
import { computeEvents } from "@/utils/eventHelpers";
import { redirect } from "next/navigation";
import Link from "next/link";
import type { ElementType } from "react";
import {
  UsersThree,
  GitMerge,
  CalendarDots,
  MapTrifold,
  Gear,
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
import { MiniTreeCard } from "@/components/families/dashboard/MiniTreeCard";
import { FamilyNewsWidget } from "@/components/families/dashboard/FamilyNewsWidget";
import ShareCard from "@/components/ShareCard";
import { FamilyOriginsWidget } from "@/components/families/dashboard/FamilyOriginsWidget";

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

  const [tNav, tFam, tDash] = await Promise.all([
    getTranslations("nav"),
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

  const navItems = [
    { href: `/f/${slug}/members`, icon: UsersThree, label: tNav("members"), desc: tNav("membersDesc") },
    { href: `/f/${slug}/tree`, icon: GitMerge, label: tNav("tree"), desc: tNav("treeDesc") },
    { href: `/f/${slug}/events`, icon: CalendarDots, label: tNav("events"), desc: tNav("eventsDesc") },
    { href: `/f/${slug}/map`, icon: MapTrifold, label: tNav("map"), desc: tNav("mapDesc") },
    { href: `/f/${slug}/settings`, icon: Gear, label: tNav("settings"), desc: tNav("settingsDesc") },
  ];

  return (
    <main className="min-h-screen bg-stone-50 dark:bg-stone-900 p-4 sm:p-6 lg:p-8">
      <div className="max-w-6xl mx-auto">
        {/* Family Header + Data Health Bar */}
        <div className="fade-in stagger-1 bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 p-6 mb-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Link
                  href="/families"
                  className="text-xs text-stone-400 hover:text-teal-600 transition-colors"
                >
                  ← {tDash("familyList")}
                </Link>
              </div>
              <h1 className="text-2xl sm:text-3xl font-serif font-bold text-stone-800 dark:text-stone-100">
                {family.name}
              </h1>
              {family.description && (
                <p className="text-stone-500 dark:text-stone-400 mt-1 text-sm">
                  {family.description}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-3 mt-3">
                <span className="flex items-center gap-1.5 text-xs font-medium text-stone-600 dark:text-stone-300 bg-stone-100 dark:bg-stone-700 px-3 py-1 rounded-full">
                  <RoleIcon size={13} className="text-amber-600" />
                  {roleLabels[membership.role]}
                </span>
                <span className="flex items-center gap-1 text-xs text-stone-500 dark:text-stone-400">
                  <UsersThree weight="duotone" size={14} />
                  {tDash("memberCount", { count: totalMembers })}
                </span>
              </div>
            </div>

            {/* Data Health Progress Bar */}
            <div className="md:w-64 bg-stone-50 dark:bg-stone-700/40 p-3.5 rounded-xl border border-stone-100 dark:border-stone-700">
              <div className="flex justify-between items-center text-xs font-medium text-stone-600 dark:text-stone-300 mb-1.5">
                <span>{tDash("dataHealth")}</span>
                <span className="font-bold text-teal-600 dark:text-teal-400">
                  {dataHealthPercent}%
                </span>
              </div>
              <div className="w-full bg-stone-200 dark:bg-stone-600 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-teal-600 dark:bg-teal-400 h-2 rounded-full transition-all duration-500"
                  style={{ width: `${dataHealthPercent}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        <PlanBanner tier={planTier} memberCount={totalMembers} memberMax={50} familyId={family.id} />

        {/* Share: public tree QR + canonical link (privateLink reflects family visibility) */}
        <div className="fade-in stagger-1 mb-6">
          <ShareCard
            url={`/f/${slug}/tree`}
            name={tDash("shareName", { name: family.name })}
            privateLink={!family.is_public}
          />
        </div>

        {/* Self-assignment card — link the signed-in account to a member */}
        <div className="fade-in stagger-1 mb-6">
          <AssignSelfToFamily
            familyId={family.id}
            familyName={family.name}
            familySlug={slug}
          />
        </div>

        {/* Core Stats Row (4 Cards) */}
        <div className="fade-in stagger-2">
          <FamilyStatsRow
            totalMembers={totalMembers}
            generationsCount={generationsCount}
            maleCount={maleCount}
            femaleCount={femaleCount}
            deceasedCount={deceasedCount}
          />
        </div>

        {/* Family origins — cội nguồn dòng họ */}
        <div className="fade-in stagger-2 mb-6">
          <FamilyOriginsWidget
            familyId={family.id}
            familyName={family.name}
            description={family.description ?? null}
          />
        </div>

        {/* Bento Grid Layout */}
        <div className="fade-in stagger-3 grid grid-cols-1 lg:grid-cols-12 gap-6 mb-8">
          {/* Left Main Column (Span 7) */}
          <div className="lg:col-span-7 flex flex-col">
            <QuickToolsPanel />
            <div className="flex-1">
              <UpcomingEventsWidget slug={slug} events={upcomingEvents} />
            </div>
          </div>

          {/* Right Secondary Column (Span 5) */}
          <div className="lg:col-span-5 flex flex-col gap-6">
            <FamilyNewsWidget
              slug={slug}
              familyId={family.id}
              canEdit={canEdit}
            />
            <MiniTreeCard slug={slug} />
            <RecentActivitiesWidget activities={recentActivities} />
          </div>
        </div>

        {/* Bottom Navigation Hub / Settings Shortcuts */}
        <div className="fade-in stagger-4 pt-4 border-t border-stone-200 dark:border-stone-800">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-400 dark:text-stone-500 mb-3">
            {tDash("quickNav")}
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {navItems.map((item, idx) => (
              <Link
                key={item.href}
                href={item.href}
                className={`fade-in stagger-${idx + 1} flex items-center gap-2.5 bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 p-3 hover:border-teal-400 hover:shadow-2xs hover:-translate-y-0.5 transition-all duration-200 group`}
              >
                <div className="p-1.5 bg-amber-50 dark:bg-amber-900/20 rounded-lg group-hover:bg-teal-100 transition-colors">
                  <item.icon size={16} className="text-amber-600 dark:text-amber-400" />
                </div>
                <span className="font-medium text-stone-700 dark:text-stone-200 text-xs truncate">
                  {item.label}
                </span>
              </Link>
            ))}

            {/* Archive/Delete — owner only */}
            {membership.role === "owner" && (
              <Link
                href={`/f/${slug}/settings/delete`}
                className="flex items-center gap-2.5 bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 p-3 hover:border-rose-300 hover:shadow-2xs transition-all group"
              >
                <div className="p-1.5 bg-rose-50 dark:bg-rose-900/20 rounded-lg">
                  <Gear weight="duotone" size={16} className="text-rose-400" />
                </div>
                <span className="font-medium text-stone-700 dark:text-stone-200 text-xs truncate">
                  {tDash("manage")}
                </span>
              </Link>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}