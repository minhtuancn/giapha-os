import type { NextRequest } from "next/server";
import { type Done, MOST_ROWS, type Proposal } from "@/lib/assistant/proposals";
import { getDb } from "@/lib/db";
import { requireFamilyContext } from "@/utils/api/auth";
import { getCorsHeaders } from "@/utils/api/cors";

const METHODS = "GET, PATCH, DELETE, OPTIONS";
type Context = { params: Promise<{ id: string }> };

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, METHODS) });
}

/** The conversation when it is the caller's, or the answer that it is not. */
async function find(request: NextRequest, { params }: Context) {
  const headers = getCorsHeaders(request, METHODS);
  const caller = await requireFamilyContext(request);
  if ("error" in caller) return { refusal: Response.json({ error: caller.error.message, code: "FORBIDDEN" }, { status: caller.error.status, headers }) };
  const { id } = await params;
  const db = getDb(caller.familyId);
  const { data } = await db.from("assistant_conversations").select("id").eq("id", id).eq("user_id", caller.auth.userId!).maybeSingle();
  if (!data) return { refusal: Response.json({ error: "Conversation not found", code: "NOT_FOUND" }, { status: 404, headers }) };
  return { db, id, headers };
}

export async function GET(request: NextRequest, context: Context) {
  const found = await find(request, context);
  if (found.refusal) return found.refusal;
  const { data, error } = await found.db
    .from("assistant_messages")
    .select("role, content, source, proposals")
    .eq("conversation_id", found.id)
    .order("created_at", { ascending: true })
    .execute();
  if (error) return Response.json({ error: "Failed to fetch messages", code: "DB_ERROR" }, { status: 500, headers: found.headers });
  return Response.json({ messages: data ?? [] }, { headers: found.headers });
}

/** Remembers that a proposal was saved or set aside. The change itself went through its own route. */
export async function PATCH(request: NextRequest, context: Context) {
  const found = await find(request, context);
  if (found.refusal) return found.refusal;
  const body = (await request.json().catch(() => null)) as { proposal_id?: unknown; done?: { person?: Partial<NonNullable<Done["person"]>> | null; event?: unknown; saved?: unknown; undone?: unknown; left?: unknown } } | null;
  const { data } = await found.db.from("assistant_messages").select("id, proposals").eq("conversation_id", found.id).execute();
  const message = ((data ?? []) as Array<{ id: string; proposals: Proposal[] }>).find(({ proposals }) => proposals.some(({ id }) => id === body?.proposal_id));
  if (!message || !body?.done) return Response.json({ error: "Proposal not found", code: "NOT_FOUND" }, { status: 404, headers: found.headers });
  const { person } = body.done;
  const done: Done = {
    person: typeof person?.id === "string" ? { id: person.id.slice(0, 36), generation: Number(person.generation) || null, branch_id: typeof person.branch_id === "string" ? person.branch_id.slice(0, 36) : null } : null,
    ...(body.done.event === true && { event: true as const }),
    ...(Array.isArray(body.done.saved) && { saved: body.done.saved.filter((id): id is string => typeof id === "string").slice(0, MOST_ROWS).map((id) => id.slice(0, 36)) }),
    ...(body.done.undone === true && { undone: true as const }),
    ...(Number(body.done.left) > 0 && { left: Math.min(MOST_ROWS, Math.floor(Number(body.done.left))) }),
  };
  const proposals = message.proposals.map((proposal) => (proposal.id === body.proposal_id ? { ...proposal, done } : proposal));
  const { error } = await found.db.from("assistant_messages").update({ proposals }).eq("id", message.id).execute();
  if (error) return Response.json({ error: "Failed to update", code: "DB_ERROR" }, { status: 500, headers: found.headers });
  return Response.json({ ok: true }, { headers: found.headers });
}

export async function DELETE(request: NextRequest, context: Context) {
  const found = await find(request, context);
  if (found.refusal) return found.refusal;
  const { error } = await found.db.from("assistant_conversations").delete().eq("id", found.id).execute();
  if (error) return Response.json({ error: "Failed to delete", code: "DB_ERROR" }, { status: 500, headers: found.headers });
  return Response.json({ ok: true }, { headers: found.headers });
}
