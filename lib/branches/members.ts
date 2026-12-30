import "server-only";
import { getDb } from "@/lib/db";
import { tenantScope } from "@/utils/api/permissions";
import type { AuthResult } from "@/utils/api/auth";
import { logAudit } from "@/utils/auditLog";

/** Puts people of the family into a branch, or takes them out with null, and notes it in the history of each. Returns how many changed. */
export async function setBranch(auth: AuthResult, branchId: string | null, ids: string[]): Promise<number> {
  if (!ids.length) return 0;
  const db = getDb(tenantScope(auth));
  const { data, error } = await db.from("persons").select("id, full_name, branch_id, family_id").in("id", ids).execute();
  if (error) throw new Error(error);
  const changed = ((data ?? []) as Array<{ id: string; full_name: string; branch_id: string | null; family_id: string }>).filter((person) => person.branch_id !== branchId);
  if (!changed.length) return 0;
  const saved = await db.from("persons").update({ branch_id: branchId }).in("id", changed.map(({ id }) => id)).execute();
  if (saved.error) throw new Error(saved.error);
  await logAudit(
    { userId: auth.userId, familyId: changed[0].family_id },
    ...changed.map(({ id, full_name }) => ({ personId: id, personName: full_name, action: "update" as const, changes: [{ field: "branch_id", before: null, after: null }] })),
  );
  return changed.length;
}
