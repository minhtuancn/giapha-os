import { NextRequest } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { isFamilyEditor, tenantScope } from "@/utils/api/permissions";
import { getCorsHeaders } from "@/utils/api/cors";
import { getDb } from "@/lib/db";
import { AssistantError } from "@/lib/assistant/chat";
import { write } from "@/lib/assistant/write";

const METHODS = "POST, OPTIONS";
const LANGUAGES: Record<string, string> = { vi: "tiếng Việt", en: "English", zh: "中文" };

// Only these columns reach the AI provider: no contact or identity details.
const FACT_FIELDS =
  "id, full_name, gender, birth_year, death_year, is_deceased, generation, birth_order, other_names, place_of_birth, birth_name, common_name, saint_name, religious_title, civil_title, occupation_detail, position, company, education_level, school_name, note";

const FACT_LABELS: Array<[string, string]> = [
  ["full_name", "Họ tên"],
  ["birth_name", "Tên khai sinh"],
  ["common_name", "Tên thường gọi"],
  ["other_names", "Tên khác"],
  ["saint_name", "Tên thánh"],
  ["birth_year", "Năm sinh"],
  ["death_year", "Năm mất"],
  ["generation", "Đời thứ"],
  ["birth_order", "Con thứ"],
  ["place_of_birth", "Nơi sinh"],
  ["civil_title", "Chức danh"],
  ["religious_title", "Phẩm hàm"],
  ["occupation_detail", "Nghề nghiệp"],
  ["position", "Chức vụ"],
  ["company", "Nơi làm việc"],
  ["education_level", "Học vấn"],
  ["school_name", "Trường học"],
  ["note", "Ghi chú"],
];

function json(request: Request, data: unknown, status = 200) {
  return Response.json(data, { status, headers: getCorsHeaders(request, METHODS) });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, METHODS) });
}

/** POST /api/v1/ai/biography — a draft for the editor to review; nothing is saved. */
export async function POST(request: NextRequest) {
  const auth = await verifyAuth(request);
  const fail = (error: string, code: string, status: number) =>
    json(request, { error, code }, status);

  if (!auth.valid) return fail("Unauthorized", "UNAUTHORIZED", 401);
  if (!isFamilyEditor(auth)) return fail("Insufficient permissions", "FORBIDDEN", 403);
  if (!auth.familyId) return fail("No family context", "NO_FAMILY", 400);

  const body = await request.json().catch(() => null);
  const personId = typeof body?.personId === "string" ? body.personId : "";
  if (!personId) return fail("personId is required", "BAD_REQUEST", 400);
  const language = LANGUAGES[body?.locale as string] ?? LANGUAGES.vi;

  try {
    const db = getDb(tenantScope(auth));

    const { data: person } = await db
      .from("persons")
      .select(FACT_FIELDS)
      .eq("id", personId)
      .maybeSingle();
    if (!person) return fail("Person not found", "NOT_FOUND", 404);

    const { data: relationships } = await db
      .from("relationships")
      .select("type, person_a, person_b")
      .or(`person_a.eq.${personId},person_b.eq.${personId}`)
      .execute();
    const rels = (relationships ?? []) as Array<{ type: string; person_a: string; person_b: string }>;
    const otherIds = rels.map((r) => (r.person_a === personId ? r.person_b : r.person_a));

    const relatives = new Map<string, { full_name: string; is_deceased: boolean | null; death_year: number | null }>();
    if (otherIds.length > 0) {
      const { data } = await db
        .from("persons")
        .select("id, full_name, is_deceased, death_year")
        .in("id", otherIds)
        .execute();
      for (const { id, ...rest } of (data ?? []) as Array<{ id: string; full_name: string; is_deceased: boolean | null; death_year: number | null }>) relatives.set(id, rest);
    }

    const isChildLink = (type: string) => type === "biological_child" || type === "adopted_child";
    const dead = (who: { is_deceased?: unknown; death_year?: unknown }) => Boolean(who.is_deceased || who.death_year);
    const relativeNames = (hideLiving: boolean, matches: (r: (typeof rels)[number]) => boolean) =>
      rels
        .filter(matches)
        .flatMap((r) => relatives.get(r.person_a === personId ? r.person_b : r.person_a) ?? [])
        .filter((relative) => !hideLiving || dead(relative))
        .map(({ full_name }) => full_name)
        .join(", ");

    const record = person as Record<string, unknown>;
    const facts = FACT_LABELS.filter(([field]) => record[field]).map(
      ([field, label]) => `${label}: ${record[field]}`,
    );
    facts.push(`Giới tính: ${record.gender === "male" ? "nam" : record.gender === "female" ? "nữ" : "khác"}`);
    facts.push(`Tình trạng: ${record.is_deceased ? "đã mất" : "còn sống"}`);
    const about = (hideLiving: boolean) =>
      (
        [
          ["Cha mẹ", (r) => isChildLink(r.type) && r.person_b === personId],
          ["Vợ/chồng", (r) => r.type === "marriage"],
          ["Con", (r) => isChildLink(r.type) && r.person_a === personId],
        ] as Array<[string, (r: (typeof rels)[number]) => boolean]>
      ).flatMap(([label, matches]) => relativeNames(hideLiving, matches).replace(/^(?=.)/, `${label}: `) || []);

    const biography = await write(auth.familyId, auth.userId!, (hideLiving) =>
      hideLiving && !dead(record)
        ? null
        : [
            {
              role: "system",
              content: `Bạn viết tiểu sử cho gia phả. Viết bằng ${language}, trang trọng, tối đa 200 từ. Chỉ dùng các dữ kiện được cung cấp, không thêm sự kiện, ngày tháng hay tính cách không có trong đó.`,
            },
            { role: "user", content: [...facts, ...about(hideLiving)].join("\n") },
          ],
    );

    return json(request, { biography });
  } catch (error) {
    if (error instanceof AssistantError && error.code === "not_configured") return fail("AI is not configured for this family", "AI_NOT_CONFIGURED", 400);
    if (error instanceof AssistantError && error.code === "quota") return fail("No questions left this month", "QUOTA", 429);
    console.error("biography draft error:", error);
    return fail("Could not write the draft", "AI_ERROR", 502);
  }
}
