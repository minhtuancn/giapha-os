import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { sameNameAbove } from "@/lib/stats/checks";
import { verifyAuth } from "@/utils/api/auth";
import { getCorsHeaders } from "@/utils/api/cors";
import { tenantScope } from "@/utils/api/permissions";

const Query = z.object({ name: z.string().trim().min(1).max(200), parents: z.string().transform((ids) => ids.split(",")).pipe(z.array(z.uuid()).min(1).max(2)) });

/** GET /api/v1/persons/namesakes?name=&parents= — the ancestors whose given name a new child would have. */
export async function GET(request: NextRequest) {
  const headers = getCorsHeaders(request, "GET, OPTIONS");
  const auth = await verifyAuth(request);
  if (!auth.valid) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers });
  const query = Query.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!query.success) return NextResponse.json({ error: "Invalid request" }, { status: 400, headers });
  const db = getDb(tenantScope(auth));
  const [people, links] = await Promise.all([
    db.from("persons").select("id, full_name").execute(),
    db.from("relationships").select("type, person_a, person_b").execute(),
  ]);
  if (people.error || links.error) return NextResponse.json({ error: "Internal server error" }, { status: 500, headers });
  const found = sameNameAbove(query.data.name, query.data.parents, (people.data ?? []) as Array<{ id: string; full_name: string }>, (links.data ?? []) as Array<{ type: string; person_a: string; person_b: string }>);
  return NextResponse.json({ names: found.map(({ full_name }) => full_name) }, { headers: { ...headers, "Cache-Control": "private, no-store" } });
}
