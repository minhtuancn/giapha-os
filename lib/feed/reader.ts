import "server-only";

import { getDb } from "@/lib/db";

/** Somebody who opens the feed, with their part in each of their families. */
export interface Reader {
  userId: string;
  /** Active families only, with the address of each. */
  families: Map<string, { name: string; slug: string; admin: boolean }>;
  platformAdmin: boolean;
}

export async function getReader(userId: string, profileRole?: string): Promise<Reader> {
  const db = getDb();
  const { data: memberships } = await db.from("family_members").select("family_id, role").eq("user_id", userId).execute();
  const roles = new Map(((memberships ?? []) as Array<{ family_id: string; role: string }>).map(({ family_id, role }) => [family_id, role]));
  const { data: families } = roles.size
    ? await db.from("families").select("id, name, slug").in("id", [...roles.keys()]).eq("status", "active").execute()
    : { data: [] };
  const platformAdmin = profileRole === "admin" || profileRole === "super_admin";
  return {
    userId,
    platformAdmin,
    families: new Map(
      ((families ?? []) as Array<{ id: string; name: string; slug: string }>).map(({ id, name, slug }) => [
        id,
        { name, slug, admin: platformAdmin || roles.get(id) === "owner" || roles.get(id) === "admin" },
      ]),
    ),
  };
}
