import "server-only";

import { getDb } from "@/lib/db";

/** An address for a new group. Addresses are one list for all families, so a name in use gets an ending. */
export async function freeAddress(name: string): Promise<string> {
  const plain = name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "nhom";
  const { data } = await getDb().from("groups").select("id").eq("slug", plain).limit(1).execute();
  return data?.length ? `${plain}-${crypto.randomUUID().slice(0, 6)}` : plain;
}
