import { NextRequest, NextResponse } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import { checkRateLimit } from "@/utils/bot/rateLimiter";
import { getFamilyAIConfig, callAI } from "@/utils/bot/aiClient";
import {
  computeKinship,
  type PersonNode,
  type RelEdge,
} from "@/utils/kinshipHelpers";

function json(data: unknown, status = 200) {
  return NextResponse.json(
    data,
    { status, headers: getCorsHeaders(new Request("http://localhost"), "POST, OPTIONS") },
  );
}

export async function OPTIONS() {
  const _unusedFamilyId = undefined; // TODO: add request param
  return new NextResponse(null, {
    status: 204,
    headers: getCorsHeaders(new Request("http://localhost"), "POST, OPTIONS"),
  });
}

/** POST /api/v1/ai/suggest-relationship — AI explains relationship between two persons */
export async function POST(req: NextRequest) {
  const familyId = req.headers ? req.headers.get("x-family-id") || undefined : undefined;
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
    const db = getDb(familyId);

    // Fetch both persons, family-scoped
    const { data: personsRows, error: pErr } = await db
      .from("persons")
      .select("id, full_name, gender, birth_year, birth_order, generation, is_in_law")
      .eq("family_id", auth.familyId)
      .in("id", [personAId, personBId])
      .execute();

    if (pErr) return json({ error: "Failed to fetch persons" }, 500);
    if (!personsRows || personsRows.length < 2) {
      return json({ error: "One or both persons not found in this family" }, 404);
    }

    const personA = personsRows.find((p: any) => p.id === personAId) as PersonNode;
    const personB = personsRows.find((p: any) => p.id === personBId) as PersonNode;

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
    );

    if (!kinship || kinship.distance < 0) {
      return json({ error: "No relationship path found between these two persons" }, 404);
    }

    // Check AI config + rate limit
    const cfg = await getFamilyAIConfig(auth.familyId);
    if (!cfg) return json({ error: "AI is not configured for this family" }, 400);

    const rl = await checkRateLimit(true);
    if (!rl.allowed) return json({ error: rl.reason }, 429);

    // Build prompt
    const systemPrompt = `Bạn là trợ lý gia phả. Dựa trên thông tin quan hệ đã tính toán, hãy viết một đoạn giải thích ngắn gọn (2-3 câu, tiếng Việt) về mối quan hệ giữa hai người. Chỉ dùng thông tin được cung cấp, không bịa thêm.`;

    const userPrompt = `Người A: ${personA.full_name} (${personA.gender === "male" ? "nam" : personA.gender === "female" ? "nữ" : "khác"})
Người B: ${personB.full_name} (${personB.gender === "male" ? "nam" : personB.gender === "female" ? "nữ" : "khác"})
Quan hệ chuẩn: A gọi B là "${kinship.aCallsB}", B gọi A là "${kinship.bCallsA}".
Mô tả: ${kinship.description}
Khoảng cách: ${kinship.distance} bậc.
Đường quan hệ: ${kinship.pathLabels.join(" → ")}
Hãy giải thích mối quan hệ này bằng ngôn ngữ tự nhiên.`;

    const aiRes = await callAI(
      cfg.apiKey,
      cfg.model,
      cfg.baseUrl,
      [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    );

    return json({
      relationship: kinship.aCallsB,
      aCallsB: kinship.aCallsB,
      bCallsA: kinship.bCallsA,
      description: kinship.description,
      distance: kinship.distance,
      explanation: aiRes.content,
    });
  } catch (e) {
    console.error("suggest-relationship error:", e);
    return json({ error: "Internal server error" }, 500);
  }
}
