// app/admin/page.tsx
import { getIsAdmin } from "@/utils/auth/queries";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import Link from "next/link";
import {
  UsersThree,
  TreeEvergreen,
  Cpu,
  Bell,
  ChartBar,
  Gear,
  CreditCard,
  CaretRight,
  Robot,
  Translate,
  MapPin,
  Shield,
  Monitor,
} from "@phosphor-icons/react/ssr";
import { getTranslations } from "next-intl/server";

export const dynamic = "force-dynamic";

function StatCard({
  label,
  value,
  sub,
  delta,
  accent,
  children,
}: {
  label: string;
  value: string | number;
  sub?: string;
  delta?: string;
  accent?: "amber" | "blue" | "red" | "green";
  children?: React.ReactNode;
}) {
  const accentClass = {
    amber: "text-amber-600 dark:text-amber-400",
    blue:  "text-blue-600 dark:text-blue-400",
    red:   "text-red-600 dark:text-red-400",
    green: "text-green-600 dark:text-green-400",
  }[accent ?? "amber"];

  return (
    <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm flex flex-col gap-2 dark:border-stone-700 dark:bg-stone-800">
      <p className="text-xs font-medium text-stone-500 uppercase tracking-wide dark:text-stone-400">{label}</p>
      <p className={`text-3xl font-bold ${accentClass}`}>{value}</p>
      {sub && <p className="text-sm text-stone-500 dark:text-stone-400">{sub}</p>}
      {delta && <p className="text-xs text-green-600 font-medium dark:text-green-400">{delta}</p>}
      {children}
    </div>
  );
}

function MiniBarChart({ bars }: { bars: { date: string; count: number }[] }) {
  const max = Math.max(...bars.map((b) => b.count), 1);
  return (
    <div className="flex items-end gap-1 h-10 mt-1">
      {bars.map((b) => (
        <div key={b.date} className="flex flex-col items-center gap-0.5 flex-1 group relative">
          <div
            className="w-full rounded-sm bg-amber-400 group-hover:bg-teal-500 transition-colors"
            style={{ height: `${Math.round((b.count / max) * 40)}px`, minHeight: 2 }}
          />
          <span className="text-xs text-stone-500 dark:text-stone-400 hidden group-hover:block absolute -bottom-5 whitespace-nowrap">
            {b.date.slice(5)} ({b.count})
          </span>
        </div>
      ))}
    </div>
  );
}

const NAV_LINKS = [
  { href: "/admin/users",         icon: UsersThree,      key: "users",         color: "text-indigo-600 dark:text-indigo-400", bg: "bg-indigo-50 dark:bg-indigo-900/30" },
  { href: "/admin/families",      icon: TreeEvergreen,   key: "families",      color: "text-green-600 dark:text-green-400",  bg: "bg-green-50 dark:bg-green-900/30" },
  { href: "/admin/bots",          icon: Robot,           key: "bots",          color: "text-orange-600 dark:text-orange-400", bg: "bg-orange-50 dark:bg-orange-900/30" },
  { href: "/admin/kinship-terms", icon: Translate,  key: "kinshipTerms",  color: "text-teal-600 dark:text-teal-400",   bg: "bg-teal-50 dark:bg-teal-900/30" },
  { href: "/admin/analytics",     icon: ChartBar,       key: "analytics",     color: "text-purple-600 dark:text-purple-400", bg: "bg-purple-50 dark:bg-purple-900/30" },
  { href: "/admin/subscriptions", icon: CreditCard, key: "subscriptions", color: "text-blue-600 dark:text-blue-400",    bg: "bg-blue-50 dark:bg-blue-900/30" },
  { href: "/admin/ai-settings",   icon: Cpu,        key: "aiSettings",    color: "text-amber-600 dark:text-amber-400",   bg: "bg-amber-50 dark:bg-amber-900/30" },
  { href: "/admin/reminder-logs", icon: Bell,       key: "reminders",     color: "text-rose-600 dark:text-rose-400",    bg: "bg-rose-50 dark:bg-rose-900/30" },
  { href: "/admin/admin-units",   icon: MapPin,     key: "adminUnits",    color: "text-amber-600 dark:text-amber-400",   bg: "bg-amber-50 dark:bg-amber-900/30" },
  { href: "/admin/privacy",       icon: Shield,     key: "privacy",       color: "text-indigo-600 dark:text-indigo-400",  bg: "bg-indigo-50 dark:bg-indigo-900/30" },
  { href: "/admin/system-settings", icon: Gear, key: "system",        color: "text-stone-600 dark:text-stone-300",   bg: "bg-stone-100 dark:bg-stone-700" },
  { href: "/admin/sessions",        icon: Monitor, key: "sessions",   color: "text-teal-600 dark:text-teal-400",    bg: "bg-teal-50 dark:bg-teal-900/30" },
];

export default async function AdminDashboardPage() {
  const t = await getTranslations("admin");
  const isAdmin = await getIsAdmin();
  if (!isAdmin) redirect("/dashboard");

  const db = getDb();
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const since30d = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const since7d  = new Date(now.getTime() -  7 * 24 * 60 * 60 * 1000).toISOString();

  const [
    { data: profiles },
    { data: newProfiles },
    { data: families },
    { data: subscriptions },
    { data: reminders30d },
    { data: reminderFailed7d },
    { data: aiLast7d },
  ] = await Promise.all([
    db.from("profiles").select("id, is_active").execute(),
    db.from("profiles").select("id").gte("created_at", startOfMonth).execute(),
    db.from("families").select("id, status").execute(),
    db.from("subscriptions").select("ai_requests_used, ai_requests_limit").execute(),
    db.from("reminder_logs").select("status").gte("sent_at", since30d).execute(),
    db.from("reminder_logs").select("id").eq("status", "failed").gte("sent_at", since7d).execute(),
    db.from("ai_usage_events").select("created_at").gte("created_at", since7d).execute(),
  ]);

  // Stat: Users
  const activeUsers = (profiles ?? []).filter((p: { is_active: boolean }) => p.is_active).length;
  const newThisMonth = (newProfiles ?? []).length;

  // Stat: Families
  const activeFamilies = (families ?? []).filter(
    (f: { status: string }) => f.status !== "deleted",
  );

  // Count persons per family (rough total via persons table)
  const { data: personCount } = await db
    .from("persons")
    .select("id")
    .execute();
  const totalPersons = (personCount ?? []).length;

  // Stat: AI Quota — aggregate across all subscriptions
  const totalUsed  = (subscriptions ?? []).reduce(
    (s: number, r: { ai_requests_used: number }) => s + (r.ai_requests_used ?? 0), 0,
  );
  const totalLimit = (subscriptions ?? []).reduce(
    (s: number, r: { ai_requests_limit: number }) => s + (r.ai_requests_limit ?? 0), 0,
  );
  const quotaPct = totalLimit > 0 ? Math.round((totalUsed / totalLimit) * 100) : 0;
  const quotaBarColor =
    quotaPct >= 90 ? "bg-red-500" : quotaPct >= 70 ? "bg-amber-500" : "bg-green-500";

  // Stat: Reminders
  const totalReminders = (reminders30d ?? []).length;
  const sentReminders   = (reminders30d ?? []).filter(
    (r: { status: string }) => r.status === "sent",
  ).length;
  const successRate = totalReminders > 0 ? Math.round((sentReminders / totalReminders) * 100) : 100;
  const failedThisWeek = (reminderFailed7d ?? []).length;

  // Mini bar chart: last 7 days ai_usage_events
  const dayMap = new Map<string, number>();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    dayMap.set(d.toISOString().slice(0, 10), 0);
  }
  for (const row of aiLast7d ?? []) {
    const key = (row as { created_at: string }).created_at.slice(0, 10);
    if (dayMap.has(key)) dayMap.set(key, (dayMap.get(key) ?? 0) + 1);
  }
  const miniBarData = Array.from(dayMap.entries()).map(([date, count]) => ({ date, count }));

  return (
    <div className="max-w-5xl mx-auto space-y-8 px-4 sm:px-6 py-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-serif font-bold text-stone-900 dark:text-stone-100">{t("dashboard.title")}</h1>
        <p className="text-sm text-stone-500 mt-1 dark:text-stone-400">{t("dashboard.description")}</p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          label={t("dashboard.stats.activeUsers")}
          value={activeUsers}
          delta={newThisMonth > 0 ? t("dashboard.stats.newThisMonth", { count: newThisMonth }) : undefined}
          accent="blue"
        />

        <StatCard
          label={t("dashboard.stats.families")}
          value={activeFamilies.length}
          sub={t("dashboard.stats.personsTotal", { count: totalPersons })}
          accent="green"
        />

        <StatCard
          label={t("dashboard.stats.aiQuota")}
          value={`${quotaPct}%`}
          sub={t("dashboard.stats.requests", { used: totalUsed, limit: totalLimit })}
          accent={quotaPct >= 90 ? "red" : "amber"}
        >
          <div className="h-2 rounded-full bg-stone-100 overflow-hidden mt-1 dark:bg-stone-700">
            <div
              className={`h-full rounded-full ${quotaBarColor} transition-all`}
              style={{ width: `${Math.min(quotaPct, 100)}%` }}
            />
          </div>
        </StatCard>

        <StatCard
          label={t("dashboard.stats.reminders")}
          value={`${successRate}%`}
          sub={t("dashboard.stats.failuresThisWeek", { count: failedThisWeek })}
          accent={failedThisWeek > 5 ? "red" : "green"}
        />
      </div>

      {/* AI Usage Mini Bar Chart */}
      <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm dark:border-stone-700 dark:bg-stone-800">
        <p className="text-xs font-semibold text-stone-500 uppercase tracking-wide mb-3 dark:text-stone-400">
          {t("dashboard.aiRequestsLast7Days")}
        </p>
        <MiniBarChart bars={miniBarData} />
      </div>

      {/* Navigation Grid */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {NAV_LINKS.map(({ href, icon: Icon, key, color, bg }) => (
          <Link
            key={href}
            href={href}
            className="flex items-center gap-3 rounded-xl border border-stone-200 bg-white p-4 shadow-sm hover:border-teal-300 hover:shadow-md transition-all group dark:border-stone-700 dark:bg-stone-800 dark:hover:border-teal-800"
          >
            <div className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${bg}`}>
              <Icon className={`size-4 ${color}`} />
            </div>
            <span className="text-sm font-medium text-stone-800 group-hover:text-teal-700 transition-colors flex-1 dark:text-stone-100 dark:group-hover:text-teal-300">
              {t(`dashboard.navigation.${key}`)}
            </span>
            <CaretRight weight="bold" className="size-3.5 text-stone-500 dark:text-stone-400 group-hover:text-teal-500 shrink-0" />
          </Link>
        ))}
      </div>
    </div>
  );
}
