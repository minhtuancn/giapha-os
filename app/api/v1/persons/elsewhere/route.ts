import type { NextRequest } from "next/server";
import { bringIn, findElsewhere } from "@/lib/family/kin";
import { verifyAuth } from "@/utils/api/auth";
import { getCorsHeaders } from "@/utils/api/cors";
import { isFamilyEditor } from "@/utils/api/permissions";

const METHODS = "GET, POST, OPTIONS";
const STATUS = { forbidden: 403, gone: 404, taken: 409, full: 403, failed: 500 };

const answer = (request: NextRequest, data: unknown, status = 200) => Response.json(data, { status, headers: getCorsHeaders(request, METHODS) });

async function editor(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) return { refused: answer(request, { error: "Unauthorized", code: "UNAUTHORIZED" }, 401) };
  if (!auth.familyId || !isFamilyEditor(auth)) return { refused: answer(request, { error: "Insufficient permissions", code: "FORBIDDEN" }, 403) };
  return { auth };
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, METHODS) });
}

/** People by name in the caller's other families. */
export async function GET(request: NextRequest) {
  const { auth, refused } = await editor(request);
  if (refused) return refused;
  return answer(request, { persons: await findElsewhere(auth, new URL(request.url).searchParams.get("q") ?? "") });
}

/** Puts one of them into the open family. */
export async function POST(request: NextRequest) {
  const { auth, refused } = await editor(request);
  if (refused) return refused;
  const body = await request.json().catch(() => null);
  if (typeof body?.person_id !== "string" || (body.same_as != null && typeof body.same_as !== "string")) {
    return answer(request, { error: "person_id is required", code: "VALIDATION_ERROR" }, 400);
  }
  const result = await bringIn(auth, body.person_id, body.same_as ?? null);
  if (!result.ok) return answer(request, { error: "Person not added", code: result.error }, STATUS[result.error]);
  return answer(request, { person: result.person, added: result.added }, result.added ? 201 : 200);
}
