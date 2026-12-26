// app/admin/analytics/AnalyticsClient.tsx
"use client";

import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { useTranslations } from "next-intl";

interface DayBucket   { date: string; count: number }
interface MonthBucket { month: string; count: number }
interface StatusBucket { name: string; value: number }

interface AnalyticsData {
  aiByDay: DayBucket[];
  usersByMonth: MonthBucket[];
  reminderStatus: StatusBucket[];
  familiesByMonth: MonthBucket[];
}

const PIE_COLORS: Record<string, string> = {
  sent:    "#16a34a",
  failed:  "#ef4444",
  pending: "#d97706",
};
const PIE_FALLBACK = "#94a3b8";

export default function AnalyticsClient({ data }: { data: AnalyticsData }) {
  const t = useTranslations("admin");
  const { aiByDay, usersByMonth, reminderStatus, familiesByMonth } = data;

  return (
    <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
      {/* 1. AI Requests by Day */}
      <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm dark:border-stone-700 dark:bg-stone-800">
        <h2 className="text-sm font-semibold text-stone-700 mb-4 dark:text-stone-200">
          {t("analytics.charts.aiRequests")}
        </h2>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={aiByDay} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 11, fill: "#78716c" }}
              tickFormatter={(v: string) => v.slice(5)} // MM-DD
            />
            <YAxis tick={{ fontSize: 11, fill: "#78716c" }} allowDecimals={false} />
            <Tooltip
              contentStyle={{ fontSize: 12, borderRadius: 8 }}
              labelFormatter={(label) => t("analytics.charts.date", { date: String(label ?? "") })}
            />
            <Bar dataKey="count" fill="#d97706" radius={[3, 3, 0, 0]} name={t("analytics.charts.requests")} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* 2. User Growth by Month */}
      <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm dark:border-stone-700 dark:bg-stone-800">
        <h2 className="text-sm font-semibold text-stone-700 mb-4 dark:text-stone-200">
          {t("analytics.charts.newUsers")}
        </h2>
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={usersByMonth} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
            <XAxis
              dataKey="month"
              tick={{ fontSize: 11, fill: "#78716c" }}
              tickFormatter={(v: string) => v.slice(2)} // YY-MM
            />
            <YAxis tick={{ fontSize: 11, fill: "#78716c" }} allowDecimals={false} />
            <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
            <Line
              type="monotone"
              dataKey="count"
              stroke="#0284c7"
              strokeWidth={2}
              dot={{ r: 3 }}
              name={t("analytics.charts.newUsersLegend")}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* 3. Reminder Status Pie */}
      <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm dark:border-stone-700 dark:bg-stone-800">
        <h2 className="text-sm font-semibold text-stone-700 mb-4 dark:text-stone-200">
          {t("analytics.charts.reminderStatus")}
        </h2>
        <ResponsiveContainer width="100%" height={220}>
          <PieChart>
            <Pie
              data={reminderStatus}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              outerRadius={80}
              label={({ name, percent }: { name?: string; percent?: number }) =>
                `${name ?? ""} ${((percent ?? 0) * 100).toFixed(0)}%`
              }
              labelLine={false}
            >
              {reminderStatus.map((entry) => (
                <Cell
                  key={entry.name}
                  fill={PIE_COLORS[entry.name] ?? PIE_FALLBACK}
                />
              ))}
            </Pie>
            <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
            <Legend
              formatter={(value: string) => (
                <span style={{ fontSize: 12, color: "#57534e" }}>{value}</span>
              )}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>

      {/* 4. Families Created by Month */}
      <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm dark:border-stone-700 dark:bg-stone-800">
        <h2 className="text-sm font-semibold text-stone-700 mb-4 dark:text-stone-200">
          {t("analytics.charts.familiesCreated")}
        </h2>
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={familiesByMonth} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
            <defs>
              <linearGradient id="familiesGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor="#7c3aed" stopOpacity={0.25} />
                <stop offset="95%" stopColor="#7c3aed" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
            <XAxis
              dataKey="month"
              tick={{ fontSize: 11, fill: "#78716c" }}
              tickFormatter={(v: string) => v.slice(2)}
            />
            <YAxis tick={{ fontSize: 11, fill: "#78716c" }} allowDecimals={false} />
            <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
            <Area
              type="monotone"
              dataKey="count"
              stroke="#7c3aed"
              strokeWidth={2}
              fill="url(#familiesGrad)"
              name={t("analytics.charts.familiesLegend")}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
