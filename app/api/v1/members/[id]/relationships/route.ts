import { validateApiKey } from "@/utils/validateApiKey";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";

function jsonResponse(request: Request, data: unknown, status = 200) {
  return Response.json(data, { status, headers: getCorsHeaders(request, "GET, OPTIONS") });
}

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "GET, OPTIONS") });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, OPTIONS") });
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const familyId = request.headers ? request.headers.get("x-family-id") || undefined : undefined;
  const auth = await validateApiKey(request);
  if (!auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }

  // The key is instance-wide, so it must always name the family it reads.
  if (!familyId) {
    return errorResponse(request, "Missing family context — include x-family-id", "FORBIDDEN", 403);
  }

  const { id } = await params;
  const db = getDb(familyId);

  // Verify person exists
  const { data: person, error: personError } = await db
    .from("persons")
    .select("id, full_name")
    .eq("id", id)
    .single();

  if (personError || !person) {
    return errorResponse(request, "Member not found", "NOT_FOUND", 404);
  }

  const { data: relationships, error } = await db
    .from("relationships")
    .select("id, type, person_a, person_b, note")
    .or(`person_a.eq.${id},person_b.eq.${id}`)
    .execute();

  if (error) {
    return errorResponse(request, "Failed to fetch relationships", "DB_ERROR", 500);
  }

  const relatedIds = (relationships ?? []).flatMap((r) =>
    r.person_a === id ? [r.person_b] : [r.person_a],
  );

  let relatedPersons: Record<
    string,
    { id: string; full_name: string; gender: string; generation: number | null }
  > = {};
  if (relatedIds.length > 0) {
    const { data: related } = await db
      .from("persons")
      .select("id, full_name, gender, generation")
      .in("id", relatedIds)
      .execute();
    relatedPersons = Object.fromEntries((related ?? []).map((p) => [p.id, p]));
  }

  const data = (relationships ?? []).map((r) => {
    const otherId = r.person_a === id ? r.person_b : r.person_a;
    const direction = r.person_a === id ? "outgoing" : "incoming";
    return {
      id: r.id,
      type: r.type,
      direction,
      related_person: relatedPersons[otherId] ?? { id: otherId },
      note: r.note ?? null,
    };
  });

  return jsonResponse(request, { member_id: id, data });
}
