import "server-only";

import { getDb } from "@/lib/db";
import type { Change } from "@/lib/history/changes";

interface Entry {
  personId: string;
  personName: string | null | undefined;
  action: "create" | "update" | "delete";
  changes?: Change[];
}

/**
 * Adds to the history of a family. Called where the change is made, so that it
 * holds what every screen, the assistant and the API did, and nothing else.
 * Never throws: the change itself has been saved.
 */
export async function logAudit(by: { userId: string | undefined; familyId: string | null | undefined }, ...entries: Entry[]): Promise<void> {
  const { userId, familyId } = by;
  if (!userId || !familyId || !entries.length) return;
  try {
    const db = getDb(familyId);
    const { data: account } = await getDb().from("auth_users").select("email").eq("id", userId).maybeSingle();
    const { error } = await db
      .from("audit_log")
      .insert(
        entries.flatMap(({ personId, personName, action, changes }) =>
          (changes ?? [null]).map((change) => ({
            // The row of a deleted member is gone; the name stays.
            person_id: action === "delete" ? null : personId,
            person_name: personName ?? null,
            action,
            field_changed: change?.field ?? null,
            old_value: change?.before ?? null,
            new_value: change?.after ?? null,
            changed_by: userId,
            changed_by_email: (account as { email?: string } | null)?.email ?? null,
          })),
        ),
      )
      .execute();
    if (error) console.error("[history]", error);
  } catch (error) {
    console.error("[history]", error);
  }
}

/** A link between two relatives, told from the first one: "child: Nguyễn Văn An". */
export async function logLink(
  by: { userId: string | undefined; familyId: string | null | undefined },
  link: { person_a: string; person_b: string; type: string },
  what: "added" | "removed",
): Promise<void> {
  if (!by.familyId) return;
  try {
    const { data } = await getDb(by.familyId).from("persons").select("id, full_name").in("id", [link.person_a, link.person_b]).execute();
    const name = (id: string) => ((data ?? []) as Array<{ id: string; full_name: string }>).find((person) => person.id === id)?.full_name ?? null;
    const field = link.type === "marriage" ? "spouse" : link.type.endsWith("_child") ? "child" : "relative";
    const other = name(link.person_b);
    await logAudit(by, {
      personId: link.person_a,
      personName: name(link.person_a),
      action: "update",
      changes: [{ field, before: what === "removed" ? other : null, after: what === "added" ? other : null }],
    });
  } catch (error) {
    console.error("[history]", error);
  }
}
