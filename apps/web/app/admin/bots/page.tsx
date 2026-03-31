// app/admin/bots/page.tsx
import { getIsAdmin } from "@/utils/supabase/queries";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { Bot, RefreshCw } from "lucide-react";
import { retryReminderLog, toggleBotActive } from "./actions";

export const dynamic = "force-dynamic";

export default async function AdminBotsPage() {
  const isAdmin = await getIsAdmin();
  if (!isAdmin) redirect("/dashboard");

  const db = getDb();
  const now = new Date();
  const since7d = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();

  const [{ data: bots }, { data: failedLogs }] = await Promise.all([
    db.from("branch_bots")
      .select("id, platform, branch_id, is_active, created_at")
      .execute(),
    db.from("reminder_logs")
      .select("id, bot_id, status, error_message, created_at, event_type")
      .eq("status", "failed")
      .gte("created_at", since7d)
      .execute(),
  ]);

  // Count failures per bot
  const failureCount = new Map<string, number>();
  for (const log of failedLogs ?? []) {
    const row = log as { bot_id: string };
    if (row.bot_id) {
      failureCount.set(row.bot_id, (failureCount.get(row.bot_id) ?? 0) + 1);
    }
  }

  return (
    <div className="max-w-5xl mx-auto space-y-8 px-4 sm:px-6 py-8">
      <div className="flex items-center gap-3">
        <Bot className="size-6 text-orange-600" />
        <div>
          <h1 className="text-2xl font-serif font-bold text-stone-900">Bot Management</h1>
          <p className="text-sm text-stone-500 mt-0.5">Quản lý bot và nhắc nhở thất bại</p>
        </div>
      </div>

      {/* Bots List */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-stone-700 uppercase tracking-wide">
          Registered Bots ({(bots ?? []).length})
        </h2>
        <div className="rounded-xl border border-stone-200 bg-white shadow-sm overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-stone-50 border-b border-stone-200">
              <tr>
                <th className="px-4 py-3 text-left font-medium text-stone-600">Platform</th>
                <th className="px-4 py-3 text-left font-medium text-stone-600">Branch</th>
                <th className="px-4 py-3 text-left font-medium text-stone-600">Status</th>
                <th className="px-4 py-3 text-left font-medium text-stone-600">Failures (7d)</th>
                <th className="px-4 py-3 text-left font-medium text-stone-600">Created</th>
                <th className="px-4 py-3 text-right font-medium text-stone-600">Toggle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {(bots ?? []).length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-stone-400">
                    No bots configured
                  </td>
                </tr>
              )}
              {(bots ?? []).map((b) => {
                const bot = b as {
                  id: string;
                  platform: string;
                  branch_id: string;
                  is_active: boolean;
                  created_at: string;
                };
                const failures = failureCount.get(bot.id) ?? 0;
                return (
                  <tr key={bot.id} className="hover:bg-stone-50 transition-colors">
                    <td className="px-4 py-3 font-medium text-stone-800 capitalize">
                      {bot.platform}
                    </td>
                    <td className="px-4 py-3 text-stone-500 font-mono text-xs">
                      {bot.branch_id.slice(0, 8)}…
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${bot.is_active ? "bg-green-100 text-green-700" : "bg-stone-100 text-stone-500"}`}>
                        {bot.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {failures > 0 ? (
                        <span className="text-red-600 font-semibold">{failures}</span>
                      ) : (
                        <span className="text-stone-400">0</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-stone-500">
                      {new Date(bot.created_at).toLocaleDateString("vi-VN")}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <form action={async () => {
                        "use server";
                        await toggleBotActive(bot.id, !bot.is_active);
                      }}>
                        <button
                          type="submit"
                          className={`rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                            bot.is_active
                              ? "border border-red-200 text-red-600 hover:bg-red-50"
                              : "border border-green-200 text-green-700 hover:bg-green-50"
                          }`}
                        >
                          {bot.is_active ? "Deactivate" : "Activate"}
                        </button>
                      </form>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Failed Reminders */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-stone-700 uppercase tracking-wide">
          Failed Reminders — Last 7 Days ({(failedLogs ?? []).length})
        </h2>
        <div className="rounded-xl border border-stone-200 bg-white shadow-sm overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-stone-50 border-b border-stone-200">
              <tr>
                <th className="px-4 py-3 text-left font-medium text-stone-600">ID</th>
                <th className="px-4 py-3 text-left font-medium text-stone-600">Event Type</th>
                <th className="px-4 py-3 text-left font-medium text-stone-600">Error</th>
                <th className="px-4 py-3 text-left font-medium text-stone-600">Failed At</th>
                <th className="px-4 py-3 text-right font-medium text-stone-600">Retry</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {(failedLogs ?? []).length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-stone-400">
                    No failures this week
                  </td>
                </tr>
              )}
              {(failedLogs ?? []).map((log) => {
                const l = log as {
                  id: string;
                  event_type: string;
                  error_message: string | null;
                  created_at: string;
                };
                return (
                  <tr key={l.id} className="hover:bg-stone-50 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs text-stone-500">
                      {l.id.slice(0, 8)}…
                    </td>
                    <td className="px-4 py-3 text-stone-700 capitalize">{l.event_type}</td>
                    <td className="px-4 py-3 text-red-600 text-xs max-w-xs truncate">
                      {l.error_message ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-stone-500">
                      {new Date(l.created_at).toLocaleString("vi-VN")}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <form action={async () => {
                        "use server";
                        await retryReminderLog(l.id);
                      }}>
                        <button
                          type="submit"
                          className="flex items-center gap-1.5 ml-auto rounded-lg border border-blue-200 px-2.5 py-1 text-xs text-blue-700 hover:bg-blue-50 transition-colors"
                        >
                          <RefreshCw className="size-3" />
                          Retry
                        </button>
                      </form>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
