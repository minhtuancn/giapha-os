import { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { MOST_GUESTS, replyKey } from "@/lib/events/day";
import { isOccasion, repliesFor } from "@/lib/events/replies";
import { getReader } from "@/lib/feed/reader";
import { verifyAuth } from "@/utils/api/auth";
import { getCorsHeaders } from "@/utils/api/cors";

const answer = (request: Request, body: unknown, status = 200) => Response.json(body, { status, headers: getCorsHeaders(request, "PUT, OPTIONS") });

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "PUT, OPTIONS") });
}

// PUT /api/v1/event-replies { family_id, subject, occurs_on, is_coming, guests } — the caller comes to a day of the family
// or does not; is_coming null takes the answer back. Answers with who comes now.
export async function PUT(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return answer(request, { error: auth.error ?? "Unauthorized", code: "UNAUTHORIZED" }, 401);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const { family_id: familyId, subject, occurs_on: occursOn, is_coming: isComing, guests = 1 } = body ?? {};
  if (typeof familyId !== "string" || typeof subject !== "string" || typeof occursOn !== "string" || (isComing !== null && typeof isComing !== "boolean") || !Number.isInteger(guests) || (guests as number) < 1 || (guests as number) > MOST_GUESTS) {
    return answer(request, { error: "Invalid request", code: "VALIDATION_ERROR" }, 400);
  }
  try {
    const reader = await getReader(auth.userId!, auth.profileRole);
    if (!reader.families.has(familyId)) return answer(request, { error: "Not a member of this family", code: "FORBIDDEN" }, 403);
    if (!(await isOccasion(familyId, { subject, occursOn }))) return answer(request, { error: "No such event", code: "NOT_FOUND" }, 404);
    const db = getDb(familyId);
    const key = { family_id: familyId, subject, occurs_on: occursOn, user_id: reader.userId };
    const { error } =
      isComing === null
        ? await db.from("event_replies").delete().eq("family_id", familyId).eq("subject", subject).eq("occurs_on", occursOn).eq("user_id", reader.userId).execute()
        : await db.from("event_replies").upsert({ ...key, is_coming: isComing, guests: isComing ? guests : 1 }, { onConflict: "family_id,subject,occurs_on,user_id" }).execute();
    if (error) throw new Error(String(error));
    return answer(request, (await repliesFor(reader, familyId, [{ subject, occursOn }])).get(replyKey(subject, occursOn)));
  } catch (error) {
    console.error("Saving an answer to an event failed:", error);
    return answer(request, { error: "Internal server error", code: "INTERNAL_ERROR" }, 500);
  }
}
