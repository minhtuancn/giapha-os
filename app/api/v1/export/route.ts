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

  // Chỉ admin và editor mới được xuất dữ liệu
  if (!["admin", "editor"].includes(auth.userRole ?? "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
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

  // If rootId specified, collect subtree using pre-built adjacency maps (O(R) build + O(V) BFS)
  if (rootId) {
    const spouseMap = new Map<string, string[]>();
    const childrenMap = new Map<string, string[]>();
    for (const r of relationships) {
      if (r.type === "marriage") {
        (spouseMap.get(r.person_a) ?? (spouseMap.set(r.person_a, []), spouseMap.get(r.person_a)!)).push(r.person_b);
        (spouseMap.get(r.person_b) ?? (spouseMap.set(r.person_b, []), spouseMap.get(r.person_b)!)).push(r.person_a);
      } else if (r.type === "biological_child" || r.type === "adopted_child") {
        (childrenMap.get(r.person_a) ?? (childrenMap.set(r.person_a, []), childrenMap.get(r.person_a)!)).push(r.person_b);
      }
    }

    const personIds = new Set<string>();
    const queue = [rootId];
    while (queue.length > 0 && personIds.size < 10_000) {
      const current = queue.shift()!;
      if (personIds.has(current)) continue;
      personIds.add(current);
      // Duyệt cả vợ/chồng để tìm con chung của họ
      for (const sid of spouseMap.get(current) ?? []) {
        if (!personIds.has(sid)) {
          personIds.add(sid);
          queue.push(sid);
        }
      }
      for (const cid of childrenMap.get(current) ?? []) queue.push(cid);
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
