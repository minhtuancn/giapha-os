import { buildReminderEmailHtml, sendEmail } from "@/utils/email/resend";
import { getResendApiKey } from "@/lib/notifications/email";
import { getIsAdmin } from "@/utils/auth/queries";
import { NextRequest, NextResponse } from "next/server";
import { getSiteUrl } from "@/utils/siteUrl";

export async function POST(req: NextRequest): Promise<NextResponse> {
  const isAdmin = await getIsAdmin();
  if (!isAdmin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await req.json()) as { apiKey?: string; to?: string };
  // The key just typed, or the saved one.
  const apiKey = body.apiKey || (await getResendApiKey());
  if (!apiKey || !body.to) {
    return NextResponse.json({ error: "A key and an address are needed", code: "MISSING_FIELDS" }, { status: 400 });
  }

  const html = buildReminderEmailHtml({
    familyName: "Gia Phả",
    type: "birthday",
    personName: "Nguyễn Văn A",
    daysUntil: 3,
    dateLabel: "15/03",
    dashboardUrl: getSiteUrl(),
  });

  const result = await sendEmail(apiKey, {
    to: body.to,
    subject: "[Gia Phả] Test email thông báo",
    html,
  });

  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
  }
  return NextResponse.json({ ok: true, id: result.id });
}
