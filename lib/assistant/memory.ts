import type { PrismaAdapter } from "@/lib/db/prisma-adapter";

/**
 * What somebody asked the assistant to keep in mind, for them alone and in one
 * family. Never sent to an outside service: it may name the living.
 */
export interface Memory {
  id: string;
  content: string;
}
export const MOST_MEMORIES = 30;
export const LONGEST_MEMORY = 300;

/** `db` is confined to the family. */
export async function memoriesOf(db: PrismaAdapter, userId: string): Promise<Memory[]> {
  const { data } = await db.from("assistant_memories").select("id, content").eq("user_id", userId).order("created_at", { ascending: true }).limit(MOST_MEMORIES).execute();
  return (data ?? []) as Memory[];
}

export async function remember(db: PrismaAdapter, familyId: string, userId: string, content: string): Promise<"kept" | "known" | "full" | "failed"> {
  const text = content.replace(/\s+/g, " ").trim().slice(0, LONGEST_MEMORY);
  const before = await memoriesOf(db, userId);
  if (!text || before.some((memory) => memory.content === text)) return "known";
  if (before.length >= MOST_MEMORIES) return "full";
  const { error } = await db.from("assistant_memories").insert({ family_id: familyId, user_id: userId, content: text }).execute();
  return error ? "failed" : "kept";
}

export async function forget(db: PrismaAdapter, userId: string, id: string): Promise<boolean> {
  const { error } = await db.from("assistant_memories").delete().eq("id", id).eq("user_id", userId).execute();
  return !error;
}
