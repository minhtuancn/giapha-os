import "server-only";

import { getDb } from "@/lib/db";
import { getUser } from "@/utils/auth/queries";

export type ActivityType =
  | "member_added"
  | "member_updated"
  | "member_deceased_marked"
  | "family_event_created"
  | "grave_added"
  | "grave_updated";

export async function logActivity(
  activity_type: ActivityType,
  message: string,
  options: {
    family_id: string | null;
    subject_person_id?: string;
    related_id?: string;
    related_type?: string;
    meta?: Record<string, unknown>;
    is_public?: boolean;
  },
) {
  try {
    const db = getDb();
    const user = await getUser();

    await db.from("activity_feed").insert({
      activity_type,
      actor_user_id: user?.id ?? null,
      subject_person_id: options.subject_person_id ?? null,
      related_id: options.related_id ?? null,
      related_type: options.related_type ?? null,
      message,
      family_id: options.family_id,
      meta: options.meta ?? null,
      is_public: options.is_public ?? false,
    }).execute();
  } catch {
    // Activity logging is non-critical — never throw
  }
}
