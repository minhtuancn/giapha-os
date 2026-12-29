"use client";

import { GenderSign } from "@/components/icons";
import { maskName } from "@/utils/privacy";
import { Announcement, Person, PublicFamilyStats } from "@/types";
import { useTranslations } from "next-intl";
import { ArrowRight, Bell, Cake, FlowerTulip, SignIn, UsersThree, GitBranch, Stack, Heart, PushPin, TrendUp, FlowerLotus } from "@phosphor-icons/react";
import Link from "next/link";

interface UpcomingEvent {
  personName: string;
  type: "birthday" | "death_anniversary";
  daysUntil: number;
  dateLabel: string;
  isDeceased: boolean;
}

interface PublicDashboardProps {
  siteName: string;
  stats: PublicFamilyStats;
  announcements: Announcement[];
  upcomingEvents: UpcomingEvent[];
  recentMembers: Pick<Person, "id" | "full_name" | "is_deceased" | "gender" | "birth_year">[];
}

export default function PublicDashboard({
  siteName,
  stats,
  announcements,
  upcomingEvents,
  recentMembers,
}: PublicDashboardProps) {
  const tp = useTranslations("public");
  const ts = useTranslations("stats");
  const tt = useTranslations("time");
  const td = useTranslations("dashboard");
  const te = useTranslations("events");

  const pinnedAnnouncements = announcements.filter((a) => a.is_pinned);
  const regularAnnouncements = announcements.filter((a) => !a.is_pinned);

  return (
    <div className="max-w-5xl mx-auto px-4 py-10 sm:py-14 space-y-10">

      {/* ── Page Header ── */}
      <header className="text-center space-y-4">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-700 text-amber-700 dark:text-amber-300 text-sm font-medium">
          <span className="size-2 rounded-full bg-amber-400 animate-pulse" />
          {tp("publicBadge")}
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold font-serif text-stone-800 dark:text-stone-100 leading-tight">
          {siteName}
        </h1>
        <p className="text-stone-500 dark:text-stone-400 max-w-md mx-auto text-sm">
          {tp("publicTagline")}
        </p>
        <div className="flex items-center justify-center gap-3 pt-1">
          <Link
            href="/login"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-stone-950 font-semibold text-sm transition-all shadow-sm hover:shadow-amber-200 hover:-translate-y-0.5"
          >
            <SignIn weight="duotone" className="size-4" />
            {tp("loginToViewFull")}
          </Link>
        </div>
      </header>

      {/* ── Stats Row ── */}
      <section>
        <div className="flex items-center gap-2 mb-4">
          <TrendUp weight="duotone" className="size-4 text-stone-500 dark:text-stone-400" />
          <h2 className="text-sm font-semibold text-stone-500 dark:text-stone-400 uppercase tracking-wide">{tp("familyStats")}</h2>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { label: ts("totalMembers"), value: stats.totalMembers, icon: UsersThree, color: "text-amber-600", bg: "bg-amber-50", border: "border-amber-200/60" },
            { label: ts("generations"), value: stats.totalGenerations, icon: Stack, color: "text-teal-600", bg: "bg-teal-50", border: "border-teal-200/60" },
            { label: ts("branches"), value: stats.totalBranches, icon: GitBranch, color: "text-emerald-600", bg: "bg-emerald-50", border: "border-emerald-200/60" },
            { label: ts("living"), value: stats.totalLiving, icon: Heart, color: "text-rose-600", bg: "bg-rose-50", border: "border-rose-200/60" },
            { label: ts("deceased"), value: stats.totalDeceased, icon: FlowerTulip, color: "text-amber-600", bg: "bg-amber-50", border: "border-amber-200/60" },
          ].map((s) => (
            <div
              key={s.label}
              className={`flex flex-col items-center gap-2 p-4 rounded-2xl bg-white dark:bg-stone-800 border ${s.border} shadow-sm hover:shadow-md transition-shadow`}
            >
              <div className={`p-2 rounded-xl ${s.bg}`}>
                <s.icon className={`size-5 ${s.color}`} />
              </div>
              <span className="text-2xl font-bold text-stone-800 dark:text-stone-100">{s.value.toLocaleString("vi-VN")}</span>
              <span className="text-xs text-stone-500 dark:text-stone-400 font-medium">{s.label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* ── Pinned Announcements ── */}
      {pinnedAnnouncements.length > 0 && (
        <section className="space-y-3">
          {pinnedAnnouncements.map((ann) => (
            <div
              key={ann.id}
              className="flex items-start gap-4 p-4 rounded-2xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 shadow-sm"
            >
              <div className="p-2 rounded-xl bg-amber-100 shrink-0">
                <PushPin weight="duotone" className="size-4 text-amber-600" />
              </div>
              <div>
                <h3 className="font-semibold text-amber-900 dark:text-amber-200 text-sm">{ann.title}</h3>
                {ann.content && (
                  <p className="text-amber-800/80 dark:text-amber-300/80 text-sm mt-0.5 leading-relaxed whitespace-pre-line">
                    {ann.content}
                  </p>
                )}
              </div>
            </div>
          ))}
        </section>
      )}

      {/* ── Two column grid: Events + Members ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        {/* Upcoming Events */}
        {upcomingEvents.length > 0 ? (
          <section className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200/60 dark:border-stone-700 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-stone-100 dark:border-stone-700 flex items-center justify-between">
              <h2 className="font-semibold text-stone-800 dark:text-stone-200 flex items-center gap-2 text-sm">
                <Bell weight="duotone" className="size-4 text-amber-500" />
                {te("upcomingEvents")}
              </h2>
              <span className="text-xs bg-amber-50 text-amber-700 font-semibold px-2 py-0.5 rounded-full border border-amber-100">
                {tt("thirtyDays")}
              </span>
            </div>
            <ul className="divide-y divide-stone-50 dark:divide-stone-700">
              {upcomingEvents.slice(0, 6).map((evt, i) => (
                <li key={i} className="flex items-center gap-3 px-5 py-3 hover:bg-stone-50/60 dark:hover:bg-stone-700/60 transition-colors">
                  <div
                    className={`size-8 rounded-lg flex items-center justify-center shrink-0 ${
                      evt.type === "birthday" ? "bg-amber-50 text-amber-600" : "bg-amber-50 text-amber-600"
                    }`}
                  >
                    {evt.type === "birthday" ? <Cake weight="duotone" className="size-4" /> : <FlowerTulip weight="duotone" className="size-4" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-stone-700 dark:text-stone-300 truncate">
                      {evt.isDeceased ? evt.personName : maskName(evt.personName)}
                    </p>
                    <p className="text-xs text-stone-500 dark:text-stone-500">
                      {evt.dateLabel}
                      {evt.daysUntil === 0 ? ` · ${tt("today")}` : evt.daysUntil === 1 ? ` · ${tt("tomorrow")}` : ` · ${tt("daysRemaining", { count: evt.daysUntil })}`}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <section className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200/60 dark:border-stone-700 shadow-sm p-8 flex flex-col items-center justify-center text-center gap-2">
            <Bell weight="duotone" className="size-8 text-stone-200 dark:text-stone-600" />
            <p className="text-sm text-stone-500 dark:text-stone-500 font-medium">{tp("noUpcomingEvents")}</p>
          </section>
        )}

        {/* Recent Members */}
        {recentMembers.length > 0 ? (
          <section className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200/60 dark:border-stone-700 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-stone-100 dark:border-stone-700 flex items-center justify-between">
              <h2 className="font-semibold text-stone-800 dark:text-stone-200 flex items-center gap-2 text-sm">
                <UsersThree weight="duotone" className="size-4 text-teal-500" />
                {tp("recentlyAdded")}
              </h2>
              <Link href="/login" className="text-xs text-amber-600 hover:underline flex items-center gap-1">
                {td("viewAll")} <ArrowRight weight="bold" className="size-3" />
              </Link>
            </div>
            <ul className="divide-y divide-stone-50 dark:divide-stone-700">
              {recentMembers.map((member) => (
                <li key={member.id} className="flex items-center gap-3 px-5 py-3 hover:bg-stone-50/60 dark:hover:bg-stone-700/60 transition-colors">
                  <div className="size-8 rounded-full bg-gradient-to-br from-amber-100 to-stone-100 dark:from-amber-900/40 dark:to-stone-700 flex items-center justify-center shrink-0 text-stone-500 dark:text-stone-300 text-xs font-bold border border-stone-200 dark:border-stone-600">
                    {member.is_deceased ? <FlowerLotus weight="duotone" className="size-4" /> : <GenderSign gender={member.gender} />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-stone-700 dark:text-stone-300 truncate">
                      {member.is_deceased ? member.full_name : maskName(member.full_name)}
                    </p>
                    {member.birth_year && (
                      <p className="text-xs text-stone-500 dark:text-stone-500">{tt("born", { year: member.birth_year })}</p>
                    )}
                  </div>
                  {member.is_deceased && (
                    <span className="text-xs text-amber-500 bg-amber-50 px-2 py-0.5 rounded-full shrink-0">{ts("deceased")}</span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>

      {/* ── Regular Announcements ── */}
      {regularAnnouncements.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-semibold text-stone-700 dark:text-stone-300 flex items-center gap-2 text-sm uppercase tracking-wide">
            <Bell weight="duotone" className="size-4 text-stone-500 dark:text-stone-400" />
            {tp("announcements")}
          </h2>
          {regularAnnouncements.map((ann) => (
            <div
              key={ann.id}
              className="flex items-start gap-4 p-4 rounded-2xl bg-white dark:bg-stone-800 border border-stone-200/60 dark:border-stone-700 shadow-sm hover:shadow-md transition-shadow"
            >
              <div className="p-2 rounded-xl bg-stone-50 dark:bg-stone-700 shrink-0">
                <Bell weight="duotone" className="size-4 text-stone-500 dark:text-stone-400" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-stone-800 dark:text-stone-200 text-sm">{ann.title}</h3>
                {ann.content && (
                  <p className="text-stone-600 dark:text-stone-400 text-sm mt-0.5 leading-relaxed whitespace-pre-line">
                    {ann.content}
                  </p>
                )}
                <p className="text-xs text-stone-500 dark:text-stone-500 mt-1">
                  {new Date(ann.created_at).toLocaleDateString("vi-VN")}
                </p>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* ── Login CTA ── */}
      <section className="bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20 border border-amber-200 dark:border-amber-800 rounded-2xl p-6 text-center space-y-3">
        <h3 className="font-bold font-serif text-stone-800 dark:text-stone-200 text-lg">{tp("areYouMember")}</h3>
        <p className="text-stone-500 dark:text-stone-400 text-sm">{tp("loginCTADesc")}</p>
        <Link
          href="/login"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-stone-950 font-semibold text-sm transition-all shadow-sm hover:-translate-y-0.5"
        >
          <SignIn weight="duotone" className="size-4" />
          {tp("loginNow")}
        </Link>
      </section>
    </div>
  );
}
