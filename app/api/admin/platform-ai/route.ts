import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { type ModelPlace, saveModel, switchModel, viewModel } from "@/lib/assistant/platform";
import { LIMIT_KEYS } from "@/lib/assistant/quota";
import { getDb } from "@/lib/db";
import { getIsSuperAdmin } from "@/utils/auth/queries";

const model = z.object({ baseUrl: z.string().trim().max(500), model: z.string().trim().max(200), apiKey: z.string().trim().min(1).max(500).nullish() });
const limit = z.string().regex(/^\d{0,7}$/);
const input = z.object({
  local: model.optional(),
  platform: model.optional(),
  limits: z.object({ free: limit, pro: limit }).optional(),
  on: z.object({ local: z.boolean().optional(), platform: z.boolean().optional() }).optional(),
});

/** Saves the models everybody uses. Only the super admin: the server itself calls these addresses. */
export async function POST(request: NextRequest) {
  if (!(await getIsSuperAdmin())) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });

  const { limits, on = {}, ...models } = parsed.data;
  for (const place of Object.keys(models) as ModelPlace[]) {
    const wanted = models[place];
    if (!wanted) continue;
    const problem = await saveModel(place, wanted);
    if (problem) return NextResponse.json({ error: problem }, { status: 400 });
  }
  for (const [place, wanted] of Object.entries(on)) if (!(await switchModel(place as ModelPlace, wanted))) return NextResponse.json({ error: "failed" }, { status: 500 });
  if (limits) {
    for (const tier of ["free", "pro"] as const) {
      const { error } = await getDb().from("family_settings").upsert({ setting_key: LIMIT_KEYS[tier], setting_value: limits[tier] }, { onConflict: "setting_key" }).execute();
      if (error) return NextResponse.json({ error: "failed" }, { status: 500 });
    }
  }
  return NextResponse.json({ local: await viewModel("local"), platform: await viewModel("platform") });
}
