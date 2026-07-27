import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import { NextRequest, NextResponse } from "next/server";

/**
 * GET /api/v1/export?rootId=xxx
 * Export family tree data as JSON.
 * If rootId is provided, exports subtree from that person downward.
 * Otherwise exports all data.
 */
export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(req, "GET, OPTIONS") });
}

export async function GET(req: NextRequest) {
  const familyId = req.headers ? req.headers.get("x-family-id") || undefined : undefined;
  const auth = await verifyAuth(req);
  if (!auth.valid) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: getCorsHeaders(req, "GET, OPTIONS") });
  }

  // Chỉ admin, editor, owner mới được xuất dữ liệu
  if (!["admin", "editor", "owner"].includes(auth.userRole ?? "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403, headers: getCorsHeaders(req, "GET, OPTIONS") });
  }

  const rootId = req.nextUrl.searchParams.get("rootId");
  const db = getDb(familyId);

  // Fetch all persons, relationships, graves, grave_events, and family_events
  const [personsRes, relsRes, gravesRes, graveEventsRes, familyEventsRes] = await Promise.all([
    db.from("persons").select("*").execute(),
    db.from("relationships").select("*").execute(),
    db.from("grave_records").select("*").execute(),
    db.from("grave_events").select("*").execute(),
    db.from("family_events").select("*").execute(),
  ]);

  if (personsRes.error || relsRes.error) {
    return NextResponse.json({ error: "Lỗi khi truy vấn dữ liệu" }, { status: 500, headers: getCorsHeaders(req, "GET, OPTIONS") });
  }

  let persons = personsRes.data ?? [];
  let relationships = relsRes.data ?? [];
  let graves = gravesRes.data ?? [];
  let graveEvents = graveEventsRes.data ?? [];
  let familyEvents = familyEventsRes.data ?? [];

  // If rootId specified, collect subtree using pre-built adjacency maps (O(R) build + O(V) BFS)
  if (rootId) {
    const spouseMap = new Map<string, string[]>();
    const childrenMap = new Map<string, string[]>();
    for (const r of relationships) {
      if (r.type === "marriage" || r.type === "spouse") {
        (spouseMap.get(r.person_a) ?? (spouseMap.set(r.person_a, []), spouseMap.get(r.person_a)!)).push(r.person_b);
        (spouseMap.get(r.person_b) ?? (spouseMap.set(r.person_b, []), spouseMap.get(r.person_b)!)).push(r.person_a);
      } else if (r.type === "biological_child" || r.type === "adopted_child" || r.type === "parent_child") {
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

    // Filter graves and grave events to only included persons
    const includedGraveIds = new Set<string>();
    graves = graves.filter((g) => {
      const included = personIds.has(g.person_id);
      if (included) includedGraveIds.add(g.id);
      return included;
    });
    graveEvents = graveEvents.filter((ge) => includedGraveIds.has(ge.grave_id));

    // Filter family events to those linked to included persons
    familyEvents = familyEvents.filter(
      (fe) => !fe.organizer_person_id || personIds.has(fe.organizer_person_id),
    );
  }

  const exportData = {
    version: "2.0",
    exported_at: new Date().toISOString(),
    root_person_id: rootId ?? null,
    persons,
    relationships,
    graves,
    grave_events: graveEvents,
    family_events: familyEvents,
  };

  return NextResponse.json(exportData, { headers: getCorsHeaders(req, "GET, OPTIONS") });
}
