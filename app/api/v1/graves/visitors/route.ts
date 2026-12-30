import { createHash } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { meet, visitInput } from "@/lib/graves/visitors";
import { getRedis } from "@/lib/redis/client";
import { verifyAuth } from "@/utils/api/auth";
import { checkRateLimit } from "@/utils/api/rateLimit";

/** POST: where I am in the 3D cemetery (or that I stay unseen); answers who else of the family is there. */
export async function POST(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid || !auth.userId) return NextResponse.json({ error: "Unauthorized", code: "UNAUTHORIZED" }, { status: 401 });
  const { userId, familyId } = auth;
  if (!familyId) return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  if (!checkRateLimit(`visitors:${userId}`, { maxTokens: 90, refillRate: 1, windowMs: 60_000 }).allowed) {
    return NextResponse.json({ error: "Too many requests", code: "RATE_LIMITED" }, { status: 429 });
  }
  const parsed = visitInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid input", code: "VALIDATION_ERROR" }, { status: 400 });

  try {
    const visitors = await meet(
      getRedis(),
      familyId,
      {
        id: userId,
        tag: (id) => createHash("sha256").update(`${familyId}:${id}`).digest("hex").slice(0, 12),
        // The name in the genealogy, when the account is linked to somebody of this family.
        who: async () => {
          const { data } = await getDb(familyId).from("profiles").select("full_name, linked_person_id").eq("id", userId).maybeSingle();
          const profile = data as { full_name?: string | null; linked_person_id?: string | null } | null;
          const { data: person } = profile?.linked_person_id
            ? await getDb(familyId).from("persons").select("full_name, gender").eq("id", profile.linked_person_id).maybeSingle()
            : { data: null };
          return { name: (person?.full_name ?? profile?.full_name ?? "").trim().slice(0, 80), gender: person?.gender ?? null };
        },
      },
      parsed.data,
    );
    return NextResponse.json({ visitors }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    // Without Redis the cemetery is simply visited alone.
    return NextResponse.json({ error: "Not available", code: "UNAVAILABLE" }, { status: 503 });
  }
}
