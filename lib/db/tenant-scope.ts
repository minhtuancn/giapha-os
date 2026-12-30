// lib/db/tenant-scope.ts
//
// Which tables belong to a family, and how that ownership is enforced.
// Applied by PrismaAdapter whenever it is created with a tenant scope.

import { getModelMeta, toFieldName } from "./model-metadata";

/** Tables with their own family column → Prisma accessor (to resolve @map'd names). */
const DIRECT_TABLES: Record<string, string> = {
  persons: "person",
  branches: "branch",
  relationships: "relationship",
  family_events: "familyEvent",
  grave_records: "graveRecord",
  stories: "story",
  cemeteries: "cemetery",
  family_news: "familyNews",
  gallery_albums: "galleryAlbum",
  gallery_items: "galleryItem",
  groups: "socialGroup",
  person_proposals: "personProposal",
  posts: "post",
  event_replies: "eventReply",
  webhooks: "webhook",
  api_keys: "apiKey",
  notification_settings: "notificationSettings",
  notification_log: "notificationLog",
  payment_orders: "paymentOrder",
  assistant_conversations: "assistantConversation",
  assistant_memories: "assistantMemory",
  audit_log: "auditLog",
  care_workers: "careWorker",
  care_jobs: "careJob",
};

/** Tables owned through a parent: any listed relation in the family grants access. */
const RELATED_TABLES: Record<string, string[]> = {
  // `family` is missing on rows older than their family_id column.
  custom_events: ["family", "person", "branch"],
  person_details_private: ["person"],
  branch_bots: ["branch"],
  person_photos: ["person"],
  person_letters: ["person"],
  care_reports: ["job"],
  person_verifications: ["person"],
  activity_feed: ["family", "subject_person"],
  assistant_messages: ["conversation"],
  grave_photos: ["grave"],
  grave_events: ["grave"],
  grave_tributes: ["grave"],
  family_event_attendees: ["event"],
  family_event_photos: ["event"],
  story_comments: ["story"],
  webhook_deliveries: ["webhook"],
  invitations: ["family", "branch"],
};

/** Foreign keys that must point inside the scope when a row is written. */
const PARENT_KEYS: Record<string, Record<string, string>> = {
  persons: { branch_id: "branches" },
  relationships: { person_a: "persons", person_b: "persons" },
  branches: { root_person_id: "persons" },
  custom_events: { person_id: "persons", branch_id: "branches" },
  person_details_private: { person_id: "persons" },
  person_photos: { person_id: "persons" },
  person_letters: { person_id: "persons" },
  care_jobs: { grave_id: "grave_records", worker_id: "care_workers" },
  care_reports: { job_id: "care_jobs" },
  person_verifications: { person_id: "persons" },
  activity_feed: { subject_person_id: "persons" },
  audit_log: { person_id: "persons" },
  grave_records: { person_id: "persons" },
  person_proposals: { person_id: "persons" },
  assistant_messages: { conversation_id: "assistant_conversations" },
  grave_photos: { grave_id: "grave_records" },
  grave_events: { grave_id: "grave_records" },
  grave_tributes: { grave_id: "grave_records" },
  family_events: { branch_id: "branches" },
  family_event_attendees: { event_id: "family_events", person_id: "persons" },
  family_event_photos: { event_id: "family_events" },
  stories: { person_id: "persons" },
  story_comments: { story_id: "stories" },
  invitations: { branch_id: "branches" },
  branch_bots: { branch_id: "branches" },
  notification_log: { person_id: "persons" },
};

/** Family column of the related model, where it is not `family_id`. */
const RELATION_KEYS: Record<string, string> = { webhook: "familyId", family: "id" };

/** True when the table stores the owning family itself. */
export function isTenantTable(table: string): boolean {
  return table in DIRECT_TABLES;
}

export function buildTenantWhere(table: string, familyIds: string[]): Record<string, any> | undefined {
  const family = familyIds.length === 1 ? familyIds[0] : { in: familyIds };
  if (isTenantTable(table)) {
    return { [toFieldName(getModelMeta(DIRECT_TABLES[table]), "family_id")]: family };
  }
  const relations = RELATED_TABLES[table];
  if (!relations) return undefined;
  const conditions = relations.map((relation) => ({
    [relation]: { [RELATION_KEYS[relation] ?? "family_id"]: family },
  }));
  return conditions.length === 1 ? conditions[0] : { OR: conditions };
}

/**
 * Returns the name of the first foreign key that points at a record outside
 * the scope (or at nothing), or undefined when every parent is inside it.
 */
export async function findForeignParent(
  table: string,
  rows: Record<string, any>[],
  familyIds: string[],
  getModel: (table: string) => any,
): Promise<string | undefined> {
  for (const [column, parentTable] of Object.entries(PARENT_KEYS[table] ?? {})) {
    const ids = [...new Set(rows.map((row) => row[column]).filter(Boolean))];
    if (ids.length === 0) continue;
    const found = await getModel(parentTable).count({
      where: { id: { in: ids }, AND: [buildTenantWhere(parentTable, familyIds)] },
    });
    if (found !== ids.length) return column;
  }
  return undefined;
}
