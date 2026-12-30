import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { setBranch } from "@/lib/branches/members";
import { readBranches } from "@/lib/branches/server";
import { getDb } from "@/lib/db";
import { verifyAuth } from "@/utils/api/auth";
import { getCorsHeaders } from "@/utils/api/cors";
import { isFamilyEditor, tenantScope } from "@/utils/api/permissions";

const METHODS = "POST, OPTIONS";
const Body = z.union([
  /** Everybody in the line of the branch's first person who is in no branch yet. */
  z.object({ line: z.literal(true) }),
  z.object({ add: z.array(z.uuid()).min(1).max(1000) }),
  z.object({ remove: z.array(z.uuid()).min(1).max(1000) }),
]);

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, METHODS) });
}

/** POST /api/v1/branches/[id]/members — who is in the branch. Nobody is taken out of another branch unless named. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const headers = getCorsHeaders(request, METHODS);
  const answer = (body: object, status = 200) => NextResponse.json(body, { status, headers });
  const auth = await verifyAuth(request);
  if (!auth.valid) return answer({ error: "Unauthorized" }, 401);
  if (!isFamilyEditor(auth)) return answer({ error: "Insufficient permissions" }, 403);
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return answer({ error: "Invalid request" }, 400);

  const { id } = await params;
  try {
    const { branches, people } = await readBranches(getDb(tenantScope(auth)));
    const branch = branches.find((one) => one.id === id);
    if (!branch) return answer({ error: "Branch not found" }, 404);
    if ("remove" in body.data) {
      const inside = new Set(people.filter(({ branch_id }) => branch_id === id).map((person) => person.id));
      return answer({ changed: await setBranch(auth, null, body.data.remove.filter((person) => inside.has(person))) });
    }
    return answer({ changed: await setBranch(auth, id, "line" in body.data ? branch.toAdd : body.data.add) });
  } catch (error) {
    console.error("[branches] The members could not be changed:", error);
    return answer({ error: "Internal server error" }, 500);
  }
}
