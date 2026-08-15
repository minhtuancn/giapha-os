import { getDb } from "@/lib/db";
import { getTodayLunar } from "@/utils/dateHelpers";
import { computeEvents } from "@/utils/eventHelpers";
import { getUserFamilies } from "@/utils/familyAuth";
import { getIsAdmin, getUser } from "@/utils/auth/queries";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  ChartBar,
  Robot,
  Cake,
  CalendarDots,
  Database,
  FlowerTulip,
  GitCommit,
  GitMerge,
  Heart,
  Bank,
  Stack,
  MapTrifold,
  Graph,
  Gear,
  Shield,
  StarFour,
  UserCheck,
  UserPlus,
  UsersThree,
} from "@phosphor-icons/react/ssr";
import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

/* ── Event type helpers ───────────────────────────────────────────── */
const eventTypeConfig = {
  birthday: {
    icon: Cake,
    color: "text-amber-600",
    bg: "bg-amber-50",
  },
  death_anniversary: {
    icon: FlowerTulip,
    color: "text-purple-600",
    bg: "bg-purple-50",
  },
  custom_event: {
    icon: StarFour,
    color: "text-emerald-600",
    bg: "bg-emerald-50",
  },
  grave_maintenance: {
    icon: FlowerTulip,
    color: "text-rose-600",
    bg: "bg-rose-50",
  },
};

export default async function DashboardLaunchpad() {
  const t = await getTranslations("dashboardWorkflow");
  // Multi-family: redirect to /f/[slug]/dashboard if user has families
  const user = await getUser()
  if (user) {
    const families = await getUserFamilies(user.id)
    if (families.length > 0) {
      redirect(`/f/${families[0].slug}/dashboard`)
    }
  }

  const isAdmin = await getIsAdmin();
  const db = getDb();

  /* ── Fetch members + events data ─────────────────────────────── */
  const { data: persons } = await db
    .from("persons")
    .select(
      "id, full_name, birth_year, birth_month, birth_day, death_year, death_month, death_day, lunar_death_year, lunar_death_month, lunar_death_day, lunar_death_is_leap_month, is_deceased, gender, generation, created_at, avatar_url",
    )
    .execute();

  const { data: customEvents } = await db
    .from("custom_events")
    .select("id, name, content, event_date, location, created_by")
    .execute();

  /* ── Quick stats ──────────────────────────────────────────────── */
  const totalMembers = persons?.length ?? 0;
  const totalLiving = persons?.filter((p: any) => !p.is_deceased).length ?? 0;
  const totalDeceased = persons?.filter((p: any) => p.is_deceased).length ?? 0;
  const generations = new Set(
    (persons ?? [])
      .map((p: any) => (p as { generation?: number }).generation)
      .filter(Boolean),
  );

  /* ── Pending approvals (admin only) ──────────────────────────── */
  let pendingCount = 0;
  if (isAdmin) {
    const { count } = await db
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("account_status", "pending")
      .execute();
    pendingCount = count ?? 0;
  }

  /* ── Recent members ───────────────────────────────────────────── */
  const recentMembers = (persons ?? [])
    .sort(
      (a, b) =>
        new Date(
          (b as { created_at?: string }).created_at ?? 0,
        ).getTime() -
        new Date(
          (a as { created_at?: string }).created_at ?? 0,
        ).getTime(),
    )
    .slice(0, 4);

  const allEvents = computeEvents(persons ?? [], customEvents ?? []);
  const upcomingEvents = allEvents.filter(
    (e) => e.daysUntil >= 0 && e.daysUntil <= 30,
  );

  const lunar = getTodayLunar();
  const publicFeatures = [
    {
      title: t("dashboardHome.features.familyTree.title"),
      description: t("dashboardHome.features.familyTree.description"),
      icon: <Graph weight="duotone" className="size-8 text-amber-600" />,
      href: "/dashboard/members",
      bgColor: "bg-amber-50",
      borderColor: "border-amber-200/60",
      hoverColor: "hover:border-amber-400 hover:shadow-amber-100",
    },
    // {
    //   title: "Sự kiện",
    //   description: "Quản lý ngày giỗ, họp họ và các dịp quan trọng",
    //   icon: <CalendarClock className="size-8 text-emerald-600" />,
    //   href: "/dashboard/events",
    //   bgColor: "bg-emerald-50",
    //   borderColor: "border-emerald-200/60",
    //   hoverColor: "hover:border-emerald-400 hover:shadow-emerald-100",
    // },
    {
      title: t("dashboardHome.features.familyEvents.title"),
      description: t("dashboardHome.features.familyEvents.description"),
      icon: <CalendarDots weight="duotone" className="size-8 text-emerald-600" />,
      href: "/dashboard/family-events",
      bgColor: "bg-emerald-50",
      borderColor: "border-emerald-200/60",
      hoverColor: "hover:border-emerald-400 hover:shadow-emerald-100",
    },
    {
      title: t("dashboardHome.features.kinship.title"),
      description: t("dashboardHome.features.kinship.description"),
      icon: <GitMerge weight="duotone" className="size-8 text-blue-600" />,
      href: "/dashboard/kinship",
      bgColor: "bg-blue-50",
      borderColor: "border-blue-200/60",
      hoverColor: "hover:border-blue-400 hover:shadow-blue-100",
    },
    {
      title: t("dashboardHome.features.statistics.title"),
      description: t("dashboardHome.features.statistics.description"),
      icon: <ChartBar weight="duotone" className="size-8 text-purple-600" />,
      href: "/dashboard/stats",
      bgColor: "bg-purple-50",
      borderColor: "border-purple-200/60",
      hoverColor: "hover:border-purple-400 hover:shadow-purple-100",
    },
    {
      title: t("dashboardHome.features.timeline.title"),
      description: t("dashboardHome.features.timeline.description"),
      icon: <GitCommit weight="duotone" className="size-8 text-sky-600" />,
      href: "/dashboard/timeline",
      bgColor: "bg-sky-50",
      borderColor: "border-sky-200/60",
      hoverColor: "hover:border-sky-400 hover:shadow-sky-100",
    },
    {
      title: t("dashboardHome.features.map.title"),
      description: t("dashboardHome.features.map.description"),
      icon: <MapTrifold weight="duotone" className="size-8 text-teal-600" />,
      href: "/dashboard/map",
      bgColor: "bg-teal-50",
      borderColor: "border-teal-200/60",
      hoverColor: "hover:border-teal-400 hover:shadow-teal-100",
    },
    {
      title: t("dashboardHome.features.cemeteryMap.title"),
      description: t("dashboardHome.features.cemeteryMap.description"),
      icon: <Bank weight="duotone" className="size-8 text-stone-600" />,
      href: "/dashboard/cemetery-map",
      bgColor: "bg-stone-50",
      borderColor: "border-stone-200/60",
      hoverColor: "hover:border-stone-400 hover:shadow-stone-100",
    },
    // {
    //   title: "Giới thiệu & Liên hệ",
    //   description: "Thông tin về ứng dụng và đội ngũ phát triển",
    //   icon: <Info weight="duotone" className="size-8 text-stone-600" />,
    //   href: "/about",
    //   bgColor: "bg-stone-50",
    //   borderColor: "border-stone-200/60",
    //   hoverColor: "hover:border-stone-400 hover:shadow-stone-100",
    // },
  ];

  const adminFeatures = [
    {
      title: t("dashboardHome.adminFeatures.users.title"),
      description: t("dashboardHome.adminFeatures.users.description"),
      icon: <UsersThree weight="duotone" className="size-8 text-rose-600" />,
      href: "/dashboard/users",
      bgColor: "bg-rose-50",
      borderColor: "border-rose-200/60",
      hoverColor: "hover:border-rose-400 hover:shadow-rose-100",
    },
    {
      title: t("dashboardHome.adminFeatures.lineage.title"),
      description: t("dashboardHome.adminFeatures.lineage.description"),
      icon: <Graph weight="duotone" className="size-8 text-indigo-600" />,
      href: "/dashboard/lineage",
      bgColor: "bg-indigo-50",
      borderColor: "border-indigo-200/60",
      hoverColor: "hover:border-indigo-400 hover:shadow-indigo-100",
    },
    {
      title: t("dashboardHome.adminFeatures.data.title"),
      description: t("dashboardHome.adminFeatures.data.description"),
      icon: <Database weight="duotone" className="size-8 text-teal-600" />,
      href: "/dashboard/data",
      bgColor: "bg-teal-50",
      borderColor: "border-teal-200/60",
      hoverColor: "hover:border-teal-400 hover:shadow-teal-100",
    },
    {
      title: t("dashboardHome.adminFeatures.settings.title"),
      description: t("dashboardHome.adminFeatures.settings.description"),
      icon: <Gear weight="duotone" className="size-8 text-emerald-600" />,
      href: "/dashboard/settings",
      bgColor: "bg-emerald-50",
      borderColor: "border-emerald-200/60",
      hoverColor: "hover:border-emerald-400 hover:shadow-emerald-100",
    },
    {
      title: t("dashboardHome.adminFeatures.bot.title"),
      description: t("dashboardHome.adminFeatures.bot.description"),
      icon: <Robot weight="duotone" className="size-8 text-violet-600" />,
      href: "/dashboard/settings/branches",
      bgColor: "bg-violet-50",
      borderColor: "border-violet-200/60",
      hoverColor: "hover:border-violet-400 hover:shadow-violet-100",
    },
    {
      title: t("dashboardHome.adminFeatures.superAdmin.title"),
      description: t("dashboardHome.adminFeatures.superAdmin.description"),
      icon: <Shield weight="duotone" className="size-8 text-rose-600" />,
      href: "/admin",
      bgColor: "bg-rose-50",
      borderColor: "border-rose-200/60",
      hoverColor: "hover:border-rose-400 hover:shadow-rose-100",
    },
  ];

  return (
    <main className="flex-1 flex flex-col p-4 sm:p-8 max-w-7xl mx-auto w-full">
      {/* ── Quick Stats Row ─────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
        {[
          { label: t("dashboardHome.stats.members"), value: totalMembers, icon: UsersThree, color: "text-teal-600", bg: "bg-teal-50", border: "border-teal-100" },
          { label: t("dashboardHome.stats.living"), value: totalLiving, icon: Heart, color: "text-rose-600", bg: "bg-rose-50", border: "border-rose-100" },
          { label: t("dashboardHome.stats.deceased"), value: totalDeceased, icon: FlowerTulip, color: "text-purple-600", bg: "bg-purple-50", border: "border-purple-100" },
          { label: t("dashboardHome.stats.generations"), value: generations.size, icon: Stack, color: "text-teal-600", bg: "bg-teal-50", border: "border-teal-100" },
        ].map((s, idx) => (
          <div
            key={s.label}
            className="flex flex-col items-center gap-2 p-4 rounded-2xl glass-panel hover-lift fade-in"
            style={{ animationDelay: `${idx * 100}ms` }}
          >
            <div className={`p-2 rounded-xl ${s.bg}`}>
              <s.icon className={`size-4 ${s.color}`} />
            </div>
            <span className="text-2xl font-bold text-stone-800 dark:text-stone-100">{s.value}</span>
            <span className="text-xs text-stone-500 dark:text-stone-400 font-medium">{s.label}</span>
          </div>
        ))}
      </div>

      {/* ── Admin: Pending Approvals Badge ─────────────────── */}
      {isAdmin && pendingCount > 0 && (
        <Link
          href="/dashboard/users"
          className="flex items-center gap-4 p-4 mb-6 rounded-2xl bg-amber-50 border border-amber-200 hover:border-amber-400 transition-all group"
        >
          <div className="relative">
            <div className="size-10 rounded-xl bg-amber-100 flex items-center justify-center text-amber-700">
              <UserCheck weight="duotone" className="size-5" />
            </div>
            <span className="absolute -top-1 -right-1 size-5 bg-rose-500 text-white text-xs font-bold rounded-full flex items-center justify-center">
              {pendingCount}
            </span>
          </div>
          <div className="flex-1">
            <p className="font-semibold text-amber-900 text-sm">
              {t("dashboardHome.pendingApproval", { count: pendingCount })}
            </p>
            <p className="text-xs text-amber-700/70">
              {t("dashboardHome.pendingApprovalDescription")}
            </p>
          </div>
          <ArrowRight weight="duotone" className="size-4 text-amber-400 group-hover:text-amber-600 group-hover:translate-x-1 transition-all" />
        </Link>
      )}

      {/* ── Today's Date & Upcoming Events ─────────────────── */}
      <Link
        href="/dashboard/events"
        className="group relative block overflow-hidden rounded-3xl glass-panel hover-lift fade-in mb-10"
        style={{ animationDelay: '400ms' }}
      >
        {/* Subtle background flair */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-amber-50/50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none opacity-50"></div>

        <div className="relative p-6 sm:p-8 flex flex-col md:flex-row gap-6 sm:gap-8 items-center">
          {/* Date section */}
          <div className="md:w-[35%] w-full flex flex-col items-center md:items-start text-center md:text-left gap-4 md:border-r border-stone-100 md:pr-8">
            <div className="size-16 rounded-2xl bg-stone-50 flex items-center justify-center shrink-0 border border-stone-100 shadow-sm text-stone-600 transition-transform duration-500 group-hover:scale-105 group-hover:shadow-md group-hover:border-stone-200">
              <CalendarDots weight="duotone" className="size-7" />
            </div>
            <div className="mt-1">
              <p className="text-xl sm:text-2xl font-bold text-stone-800 tracking-tight">
                {lunar.solarStr}
              </p>
              <div className="mt-3 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-stone-50 border border-stone-100">
                <span className="text-xs font-medium text-stone-500 uppercase tracking-wider">
                  {t("dashboardHome.lunarCalendar")}:
                </span>
                <span className="text-sm font-semibold text-stone-700">
                  {lunar.lunarDayStr}
                </span>
              </div>
              <p className="text-sm pl-1 flex items-center justify-center md:justify-start gap-1 text-stone-500 mt-2 font-medium">
                {t("dashboardHome.lunarYear", { year: lunar.lunarYear })}
              </p>
            </div>
          </div>

          {/* Events summary */}
          <div className="md:w-[65%] w-full flex-1">
            {upcomingEvents.length > 0 ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-stone-500 uppercase tracking-widest flex items-center gap-2.5">
                    <span className="relative flex size-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full size-2 bg-amber-500"></span>
                    </span>
                    {t("dashboardHome.upcomingEvents", { count: upcomingEvents.length })}
                  </p>
                  <ArrowRight weight="duotone" className="size-5 text-stone-300 group-hover:text-stone-500 group-hover:translate-x-1 transition-all duration-300" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {upcomingEvents.slice(0, 4).map((evt, i) => {
                    const cfg = eventTypeConfig[evt.type as keyof typeof eventTypeConfig] ?? eventTypeConfig.custom_event;
                    const Icon = cfg.icon;
                    return (
                      <div
                        key={i}
                        className="flex items-center gap-3.5 p-3 rounded-2xl bg-stone-50/50 hover:bg-stone-50 border border-transparent hover:border-stone-100 transition-all duration-300 cursor-pointer"
                      >
                        <div
                          className={`size-10 rounded-xl ${cfg.bg} flex items-center justify-center shrink-0 shadow-sm border border-white`}
                        >
                          <Icon className={`size-4 ${cfg.color}`} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="text-sm font-semibold text-stone-700 truncate block">
                            {evt.personName}
                          </span>
                          <span className="text-xs text-stone-500 font-medium pt-0.5 block">
                            {evt.daysUntil === 0
                              ? t("dashboardHome.today")
                              : evt.daysUntil === 1
                                ? t("dashboardHome.tomorrow")
                                : t("dashboardHome.daysUntil", { count: evt.daysUntil })}{" "}
                            · {evt.eventDateLabel}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
                {upcomingEvents.length > 4 && (
                  <p className="text-xs text-stone-400 mt-2 text-center sm:text-left font-medium">
                    {t("dashboardHome.moreEvents", { count: upcomingEvents.length - 4 })}
                  </p>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-full gap-3 opacity-80 py-6">
                <div className="p-4 bg-stone-50 rounded-2xl border border-stone-100 text-stone-400 transition-transform duration-500 group-hover:scale-105 group-hover:text-stone-500">
                  <CalendarDots weight="duotone" className="size-6" />
                </div>
                <p className="text-stone-500 text-center font-medium px-4">
                  {t("dashboardHome.noUpcomingEvents")}
                </p>
                <div className="flex items-center gap-2 text-sm text-stone-400 mt-1 font-medium group-hover:text-stone-600 transition-colors">
                  <span>{t("dashboardHome.viewYearEvents")}</span>
                  <ArrowRight weight="duotone" className="size-4 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
            )}
          </div>
        </div>
      </Link>

      {/* ── Recent Members ────────────────────────────────── */}
      {recentMembers.length > 0 && (
        <div className="glass-panel rounded-2xl overflow-hidden mb-10 fade-in" style={{ animationDelay: '500ms' }}>
          <div className="px-5 py-4 border-b border-stone-100/50 flex items-center justify-between">
            <h2 className="font-semibold text-stone-800 text-sm flex items-center gap-2">
              <UsersThree weight="duotone" className="size-4 text-stone-400" />
              {t("dashboardHome.recentMembers")}
            </h2>
            <div className="flex items-center gap-3">
              {/* Quick action: add member */}
              <Link
                href="/dashboard/members/new"
                className="flex items-center gap-1.5 text-xs bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 rounded-lg font-medium transition-colors"
              >
                <UserPlus weight="duotone" className="size-3" />
                {t("addMember")}
              </Link>
              <Link href="/dashboard/members" className="text-xs text-amber-600 hover:underline font-medium flex items-center gap-1">
                {t("dashboardHome.viewAll")} <ArrowRight weight="duotone" className="size-3" />
              </Link>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-stone-50">
            {recentMembers.map((m) => (
              <Link
                key={m.id}
                href={`/dashboard/members/${m.id}`}
                className="flex flex-col items-center gap-2 p-4 hover:bg-stone-50/50 transition-colors"
              >
                <div className="size-12 rounded-full overflow-hidden bg-stone-100 border border-stone-200 flex items-center justify-center text-stone-400 text-sm font-bold shrink-0">
                  {(m as { avatar_url?: string | null }).avatar_url ? (
                    <Image
                      src={(m as { avatar_url: string }).avatar_url}
                      alt={m.full_name}
                      width={48}
                      height={48}
                      className="object-cover size-full"
                    />
                  ) : (
                    <span className="text-base">{m.is_deceased ? "✝" : m.full_name?.[0] ?? "?"}</span>
                  )}
                </div>
                <div className="text-center min-w-0 w-full">
                  <p className="text-xs font-semibold text-stone-700 truncate">{m.full_name}</p>
                  {m.birth_year && <p className="text-xs text-stone-400">{m.birth_year}</p>}
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* ── Feature Grid ──────────────────────────────────── */}
      <div className="space-y-12">
        <section>
          {/* <h3 className="text-xl font-serif font-bold text-stone-700 mb-6 flex items-center gap-2">
            <span className="w-8 h-px bg-stone-300 rounded-full"></span>
            Chức năng chung
          </h3> */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {publicFeatures.map((feat, idx) => (
              <Link
                key={feat.href}
                href={feat.href}
                className="group flex flex-col p-6 rounded-2xl glass-panel hover-lift fade-in"
                style={{ animationDelay: `${(idx + 6) * 100}ms` }}
              >
                <div
                  className={`size-14 rounded-xl flex items-center justify-center mb-5 ${feat.bgColor} transition-colors duration-300 group-hover:bg-white border border-transparent group-hover:${feat.borderColor}`}
                >
                  {feat.icon}
                </div>
                <h4 className="text-lg font-bold text-stone-800 mb-2 group-hover:text-amber-700 transition-colors">
                  {feat.title}
                </h4>
                <p className="text-sm text-stone-500 line-clamp-2">
                  {feat.description}
                </p>
              </Link>
            ))}
          </div>
        </section>

        {isAdmin && (
          <section>
            <h3 className="text-xl font-serif font-bold text-rose-800 mb-6 flex items-center gap-2">
              <span className="w-8 h-px bg-rose-200 rounded-full"></span>
              {t("dashboardHome.administration")}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {adminFeatures.map((feat, idx) => (
                <Link
                  key={feat.href}
                  href={feat.href}
                  className="group flex flex-col p-6 rounded-2xl glass-panel hover-lift fade-in"
                  style={{ animationDelay: `${(idx + publicFeatures.length + 6) * 100}ms` }}
                >
                  <div
                    className={`size-14 rounded-xl flex items-center justify-center mb-5 ${feat.bgColor} transition-colors duration-300 group-hover:bg-white border border-transparent group-hover:${feat.borderColor}`}
                  >
                    {feat.icon}
                  </div>
                  <h4 className="text-lg font-bold text-stone-800 mb-2 group-hover:text-rose-700 transition-colors">
                    {feat.title}
                  </h4>
                  <p className="text-sm text-stone-500 line-clamp-2">
                    {feat.description}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
