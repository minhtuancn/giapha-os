import { NextRequest, NextResponse } from "next/server";
import { getModel } from "@/lib/assistant/platform";
import { complete, ModelError } from "@/lib/assistant/providers";
import { getIsSuperAdmin } from "@/utils/auth/queries";

/** Asks the saved model one short question. */
export async function POST(request: NextRequest) {
  if (!(await getIsSuperAdmin())) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const place = ((await request.json().catch(() => null)) as { place?: unknown } | null)?.place;
  if (place !== "local" && place !== "platform") return NextResponse.json({ error: "invalid" }, { status: 400 });

  const model = await getModel(place);
  if (!model) return NextResponse.json({ result: "not_set" });
  const start = Date.now();
  try {
    await complete({ source: place, ...model }, [{ role: "user", content: "Trả lời một từ: được" }], []);
    return NextResponse.json({ result: "ok", seconds: Math.max(1, Math.round((Date.now() - start) / 1000)) });
  } catch (error) {
    console.error(`[ai] test of the ${place} model failed:`, error);
    if (!(error instanceof ModelError)) return NextResponse.json({ result: "unreachable" });
    return NextResponse.json({ result: error.status === 401 || error.status === 403 ? "wrong_key" : "refused", status: error.status });
  }
}
