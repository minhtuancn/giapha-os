import { NextRequest, NextResponse } from "next/server";
import { getModel } from "@/lib/assistant/platform";
import { testModel } from "@/lib/assistant/providers";
import { getIsSuperAdmin } from "@/utils/auth/queries";

/** Asks the saved model one short question, and which models there are. */
export async function POST(request: NextRequest) {
  if (!(await getIsSuperAdmin())) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const place = ((await request.json().catch(() => null)) as { place?: unknown } | null)?.place;
  if (place !== "local" && place !== "platform") return NextResponse.json({ error: "invalid" }, { status: 400 });

  const model = await getModel(place);
  return NextResponse.json(await testModel(model && { source: place, ...model }));
}
