"use server";

import { getDb } from "@/lib/db";
import { getUser } from "@/utils/supabase/queries";

export async function logAudit(params: {
  personId?: string;
  personName?: string;
  action: "create" | "update" | "delete";
  fieldChanged?: string;
  oldValue?: string;
  newValue?: string;
}) {
  try {
    const user = await getUser();

    if (!user) return;

    const db = getDb();
    await db.from("audit_log").insert({
      person_id: params.personId ?? null,
      person_name: params.personName ?? null,
      action: params.action,
      field_changed: params.fieldChanged ?? null,
      old_value: params.oldValue ?? null,
      new_value: params.newValue ?? null,
      changed_by: user.id,
      changed_by_email: user.email ?? null,
    }).execute();
  } catch {
    // Silently fail — don't break the main flow
  }
}
