import { getDb } from "@/lib/db";
import { getUser } from "@/utils/auth/queries";

/** First active family of the signed-in user (dashboard index pages). */
export async function getDefaultFamily() {
  const user = await getUser();
  if (!user) return null;
  const db = getDb();
  const { data: memberships } = await db
    .from("family_members")
    .select("family_id")
    .eq("user_id", user.id)
    .execute();
  const ids = (memberships ?? []).map((m: { family_id: string }) => m.family_id);
  if (ids.length === 0) return null;
  const { data: families } = await db
    .from("families")
    .select("id, name, slug")
    .in("id", ids)
    .eq("status", "active")
    .limit(1)
    .execute();
  return (families ?? [])[0] ?? null;
}
