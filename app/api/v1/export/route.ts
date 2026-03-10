import { verifyAuth } from "@/utils/api/auth";
import { createServiceRoleClient } from "@/utils/supabase/api";
import { NextRequest, NextResponse } from "next/server";

/**
 * GET /api/v1/export?rootId=xxx
 * Export family tree data as JSON.
 * If rootId is provided, exports subtree from that person downward.
 * Otherwise exports all data.
 */
export async function GET(req: NextRequest) {
  const auth = await verifyAuth(req);
  if (!auth.valid) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rootId = req.nextUrl.searchParams.get("rootId");
  const supabase = createServiceRoleClient();

  // Fetch all persons and relationships
  const [personsRes, relsRes] = await Promise.all([
    supabase.from("persons").select("*"),
    supabase.from("relationships").select("*"),
  ]);

  if (personsRes.error || relsRes.error) {
    return NextResponse.json({ error: "Lỗi khi truy vấn dữ liệu" }, { status: 500 });
  }

  let persons = personsRes.data ?? [];
  let relationships = relsRes.data ?? [];

  // If rootId specified, collect subtree
  if (rootId) {
    const personIds = new Set<string>();
    const personsMap = new Map(persons.map((p) => [p.id, p]));

    // BFS: collect all descendants + spouses from rootId
    const queue = [rootId];
    while (queue.length > 0) {
      const current = queue.shift()!;
      if (personIds.has(current)) continue;
      personIds.add(current);

      // Add spouses
      for (const r of relationships) {
        if (r.type === "marriage") {
          if (r.person_a === current && !personIds.has(r.person_b)) {
            personIds.add(r.person_b);
          }
          if (r.person_b === current && !personIds.has(r.person_a)) {
            personIds.add(r.person_a);
          }
        }
      }

      // Add children to queue
      for (const r of relationships) {
        if (
          (r.type === "biological_child" || r.type === "adopted_child") &&
          r.person_a === current
        ) {
          queue.push(r.person_b);
        }
      }
    }

    persons = persons.filter((p) => personIds.has(p.id));
    relationships = relationships.filter(
      (r) => personIds.has(r.person_a) && personIds.has(r.person_b),
    );
  }

  const exportData = {
    version: "1.0",
    exported_at: new Date().toISOString(),
    root_person_id: rootId ?? null,
    persons,
    relationships,
  };

  return NextResponse.json(exportData);
}
