// app/api/admin/analytics/route.ts
import { NextResponse } from "next/server";
import { getIsAdmin } from "@/utils/supabase/queries";
import { getDb } from "@/lib/db";
import { groupByDay, groupByMonth } from "@/lib/analytics/grouping";

export async function GET() {
  const isAdmin = await getIsAdmin();
  if (!isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const db = getDb();

  // 1. AI requests by day (last 30 days)
  const since30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const { data: aiRows } = await db
    .from("ai_usage_events")
    .select("created_at")
    .gte("created_at", since30d)
    .execute();

  const aiByDay = groupByDay(aiRows ?? []);

  // 2. User growth by month (last 12 months)
  const since12m = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString();
  const { data: userRows } = await db
    .from("profiles")
    .select("created_at")
    .gte("created_at", since12m)
    .execute();

  const usersByMonth = groupByMonth(userRows ?? []);

  // 3. Reminder status breakdown (last 30 days)
  const { data: reminderRows } = await db
    .from("reminder_logs")
    .select("status")
    .gte("created_at", since30d)
    .execute();

  const reminderStatusMap: Record<string, number> = {};
  for (const row of reminderRows ?? []) {
    const s = (row as { status: string }).status;
    reminderStatusMap[s] = (reminderStatusMap[s] ?? 0) + 1;
  }
  const reminderStatus = Object.entries(reminderStatusMap).map(([name, value]) => ({
    name,
    value,
  }));

  // 4. Families created by month (last 12 months)
  const { data: familyRows } = await db
    .from("families")
    .select("created_at")
    .gte("created_at", since12m)
    .execute();

  const familiesByMonth = groupByMonth(familyRows ?? []);

  return NextResponse.json({
    aiByDay,
    usersByMonth,
    reminderStatus,
    familiesByMonth,
  });
}
