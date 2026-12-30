import { NextRequest, NextResponse } from "next/server";
import { isCronRequest } from "@/lib/auth/cron";
import { tellComingDays } from "@/lib/notifications/days";
import { sendDueReminders } from "@/lib/notifications/reminders";

/** GET /api/cron/reminders — called daily; sends each family its own reminders. */
export async function GET(request: NextRequest) {
  if (!isCronRequest(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    return NextResponse.json({ ...(await sendDueReminders()), told: await tellComingDays() });
  } catch (error) {
    console.error("Cron reminders error:", error);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
