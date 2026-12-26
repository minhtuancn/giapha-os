import { NextRequest } from "next/server";
import { validateApiKey } from "@/utils/validateApiKey";
import { verifyAuth } from "@/utils/api/auth";
import { tenantScope } from "@/utils/api/permissions";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";

function jsonResponse(request: NextRequest, data: unknown, status = 200) {
  return Response.json(data, { status, headers: getCorsHeaders(request, "GET, OPTIONS") });
}

function errorResponse(request: NextRequest, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "GET, OPTIONS") });
}

export async function OPTIONS(request: NextRequest) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, OPTIONS") });
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  // Support both API key and JWT auth
  const apiKeyAuth = await validateApiKey(request);
  const auth = apiKeyAuth.valid ? null : await verifyAuth(request);
  if (auth && !auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }
  const scope = auth ? tenantScope(auth) : request.headers.get("x-family-id");
  if (!scope) {
    return errorResponse(request, "Missing family context — include x-family-id", "FORBIDDEN", 403);
  }

  try {
    const { id } = await params;
    const db = getDb(scope);

    // Get all relationships where this person is involved (both directions)
    const { data: relsA, error: errA } = await db
      .from("relationships")
      .select(
        `id, type, person_a, person_b, note, marriage_order, marriage_start_year, marriage_end_year`
      )
      .eq("person_a", id)
      .execute();

    const { data: relsB, error: errB } = await db
      .from("relationships")
      .select(
        `id, type, person_a, person_b, note, marriage_order, marriage_start_year, marriage_end_year`
      )
      .eq("person_b", id)
      .execute();

    // Collect all person IDs to fetch their details
    const personIds = new Set<string>();
    (relsA || []).forEach((r) => personIds.add(r.person_b));
    (relsB || []).forEach((r) => personIds.add(r.person_a));

    const { data: personsData, error: personsErr } = await db
      .from("persons")
      .select("id, full_name, gender, generation, avatar_url, birth_year, is_in_law")
      .in("id", Array.from(personIds))
      .execute();

    if (personsErr) throw new Error(personsErr);

    const personMap = new Map<string, any>();
    (personsData || []).forEach((p: any) => personMap.set(p.id, p));

    if (errA || errB) {
      throw new Error(errA || errB);
    }

    const formattedRels: any[] = [];

    // Process relationships where this person is A
    (relsA || []).forEach((r) => {
      let direction: string = "spouse";
      if (r.type === "marriage" || r.type === "spouse") direction = "spouse";
      else if (r.type === "biological_child" || r.type === "adopted_child" || r.type === "parent_child")
        direction = "child";
      else if (r.type === "step_parent") direction = "step_child";
      else if (r.type === "sibling") direction = "sibling";
      else if (r.type === "half_sibling") direction = "half_sibling";
      else if (r.type === "godparent") direction = "godchild";

      const isSpouse = r.type === "marriage" || r.type === "spouse";
      formattedRels.push({
        id: r.id,
        type: r.type,
        direction,
        targetPerson: personMap.get(r.person_b) || null,
        note: r.note,
        marriage_order: isSpouse ? r.marriage_order : undefined,
        marriage_start_year: isSpouse ? r.marriage_start_year : undefined,
        marriage_end_year: isSpouse ? r.marriage_end_year : undefined,
      });
    });

    // Process relationships where this person is B
    (relsB || []).forEach((r) => {
      let direction: string = "spouse";
      if (r.type === "marriage" || r.type === "spouse") direction = "spouse";
      else if (r.type === "biological_child" || r.type === "adopted_child" || r.type === "parent_child")
        direction = "parent";
      else if (r.type === "step_parent") direction = "step_parent";
      else if (r.type === "sibling") direction = "sibling";
      else if (r.type === "half_sibling") direction = "half_sibling";
      else if (r.type === "godparent") direction = "godparent";

      const isSpouse2 = r.type === "marriage" || r.type === "spouse";
      formattedRels.push({
        id: r.id,
        type: r.type,
        direction,
        targetPerson: personMap.get(r.person_a) || null,
        note: r.note,
        marriage_order: isSpouse2 ? r.marriage_order : undefined,
        marriage_start_year: isSpouse2 ? r.marriage_start_year : undefined,
        marriage_end_year: isSpouse2 ? r.marriage_end_year : undefined,
      });
    });

    // Fetch in-laws (spouses of children) using already-fetched personMap
    const childrenIds = formattedRels
      .filter((r) => r.direction === "child")
      .map((r) => r.targetPerson?.id);

    if (childrenIds.length > 0) {
      const { data: childrenMarriages } = await db
        .from("relationships")
        .select(`id, person_a, person_b, type, note, marriage_order`)
        .in("type", ["marriage", "spouse"])
        .or(
          `person_a.in.(${childrenIds.join(",")}),person_b.in.(${childrenIds.join(",")})`
        )
        .execute();

      if (childrenMarriages) {
        childrenMarriages.forEach((m: any) => {
          const isAChild = childrenIds.includes(m.person_a);
          const childPerson = isAChild ? personMap.get(m.person_a) : personMap.get(m.person_b);
          const spouseId = isAChild ? m.person_b : m.person_a;
          const spousePerson = personMap.get(spouseId);

          if (spousePerson && childPerson) {
            const spouseGender = spousePerson.gender;
            let noteLabel = `Vợ/chồng của ${childPerson.full_name}`;
            if (spouseGender === "female")
              noteLabel = `Con dâu (vợ của ${childPerson.full_name})`;
            if (spouseGender === "male")
              noteLabel = `Con rể (chồng của ${childPerson.full_name})`;

            if (m.note) noteLabel += ` - ${m.note}`;

            formattedRels.push({
              id: m.id + "_inlaw",
              type: "marriage",
              direction: "child_in_law",
              targetPerson: spousePerson,
              note: noteLabel,
              marriage_order: m.marriage_order,
            });
          }
        });
      }
    }

    // Drop rows whose target person is missing (orphaned/cross-family rows)
    // so the UI never dereferences a null targetPerson.
    return jsonResponse(
      request,
      formattedRels.filter((rel) => rel.targetPerson != null),
    );
  } catch (err) {
    console.error("Error fetching relationships:", err);
    return errorResponse(
      request,
      err instanceof Error ? err.message : "Internal server error",
      "INTERNAL_ERROR",
      500
    );
  }
}
