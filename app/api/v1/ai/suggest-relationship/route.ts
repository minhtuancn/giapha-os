import { kinshipTermsFor } from "@/lib/kinship/terms";
import { NextRequest, NextResponse } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { tenantScope } from "@/utils/api/permissions";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import { write } from "@/lib/assistant/write";
import {
  computeKinship,
  type PersonNode,
  type RelEdge,
} from "@/utils/kinshipHelpers";

type Life = { is_deceased?: boolean | null; death_year?: number | null };

function json(data: unknown, status = 200) {
  return NextResponse.json(
    data,
    { status, headers: getCorsHeaders(new Request("http://localhost"), "POST, OPTIONS") },
  );
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: getCorsHeaders(new Request("http://localhost"), "POST, OPTIONS"),
  });
}

/** POST /api/v1/ai/suggest-relationship — AI explains relationship between two persons */
export async function POST(req: NextRequest) {
  const auth = await verifyAuth(req);
  if (!auth.valid) return json({ error: "Unauthorized" }, 401);
  if (!["owner", "admin", "editor"].includes(auth.userRole ?? "")) {
    return json({ error: "Forbidden" }, 403);
  }
  if (!auth.familyId) return json({ error: "No family context" }, 400);

  let body: { personAId?: string; personBId?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }

  const { personAId, personBId } = body;
  if (!personAId || !personBId) {
    return json({ error: "Both personAId and personBId are required" }, 400);
  }
  if (personAId === personBId) {
    return json({ error: "personAId and personBId must differ" }, 400);
  }

  try {
    const db = getDb(tenantScope(auth));

    // Fetch both persons, family-scoped
    const { data: personsRows, error: pErr } = await db
      .from("persons")
      .select("id, full_name, gender, birth_year, birth_order, generation, is_in_law, is_deceased, death_year")
      .eq("family_id", auth.familyId)
      .in("id", [personAId, personBId])
      .execute();

    if (pErr) return json({ error: "Failed to fetch persons" }, 500);
    if (!personsRows || personsRows.length < 2) {
      return json({ error: "One or both persons not found in this family" }, 404);
    }

    const personA = personsRows.find((p: any) => p.id === personAId) as PersonNode & Life;
    const personB = personsRows.find((p: any) => p.id === personBId) as PersonNode & Life;

    // Fetch all persons + relationships for kinship computation
    const [{ data: allPersons, error: allErr }, { data: rels, error: relErr }] =
      await Promise.all([
        db
          .from("persons")
          .select("id, full_name, gender, birth_year, birth_order, generation, is_in_law")
          .eq("family_id", auth.familyId)
          .execute(),
        db
          .from("relationships")
          .select("type, person_a, person_b")
          .eq("family_id", auth.familyId)
          .execute(),
      ]);

    if (allErr || relErr) {
      return json({ error: "Failed to fetch family data" }, 500);
    }

    const kinship = computeKinship(
      personA,
      personB,
      (allPersons ?? []) as PersonNode[],
      (rels ?? []) as RelEdge[],
      await kinshipTermsFor(auth.familyId, auth.userId),
    );

    if (!kinship || kinship.distance < 0) {
      return json({ error: "No relationship path found between these two persons" }, 404);
    }

    const gender = (person: PersonNode) => (person.gender === "male" ? "nam" : person.gender === "female" ? "nữ" : "khác");
    const living = [personA, personB].some((person) => !person.is_deceased && !person.death_year);
    // What the two call each other is known without a model; its words are an extra.
    const explanation = await write(auth.familyId, auth.userId!, (hideLiving) =>
      hideLiving && living
        ? null
        : [
            {
              role: "system",
              content: "Bạn là trợ lý gia phả. Dựa trên thông tin quan hệ đã tính toán, hãy viết một đoạn giải thích ngắn gọn (2-3 câu, tiếng Việt) về mối quan hệ giữa hai người. Chỉ dùng thông tin được cung cấp, không bịa thêm.",
            },
            {
              role: "user",
              content: `Người A: ${personA.full_name} (${gender(personA)})
Người B: ${personB.full_name} (${gender(personB)})
Quan hệ chuẩn: A gọi B là "${kinship.aCallsB}", B gọi A là "${kinship.bCallsA}".
Khoảng cách: ${kinship.distance} bậc.${hideLiving ? "" : `\nMô tả: ${kinship.description}\nĐường quan hệ: ${kinship.pathLabels.join(" → ")}`}
Hãy giải thích mối quan hệ này bằng ngôn ngữ tự nhiên.`,
            },
          ],
    ).catch(() => null);

    return json({
      relationship: kinship.aCallsB,
      aCallsB: kinship.aCallsB,
      bCallsA: kinship.bCallsA,
      description: kinship.description,
      distance: kinship.distance,
      explanation,
    });
  } catch (e) {
    console.error("suggest-relationship error:", e);
    return json({ error: "Internal server error" }, 500);
  }
}
