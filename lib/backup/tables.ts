// Which tables a family backup holds. Parents come before their children, so
// rows can be written in this order.

export interface BackupTable {
  /** Name in the backup file. */
  key: string;
  table: string;
  /** Columns that identify a row. */
  id: string[];
  /** Foreign keys, column → key of the table they point at. */
  refs?: Record<string, string>;
  /** Refs without which the row makes no sense; it is left out instead. */
  required?: string[];
  /** Columns holding the account of a user, who may not exist on this server. */
  users?: string[];
  /** Column holding the URL of a stored file. */
  file?: string;
  /** Column holding a list of such URLs. */
  files?: string;
  /** Phones and bank accounts: only in the backup of an administrator, left out of an editor's export. */
  confidential?: boolean;
}

export const BACKUP_TABLES: BackupTable[] = [
  // branches.root_person_id points forward and is filled in at the end.
  { key: "branches", table: "branches", id: ["id"], users: ["created_by"] },
  { key: "cemeteries", table: "cemeteries", id: ["id"], file: "image_url" },
  { key: "persons", table: "persons", id: ["id"], refs: { branch_id: "branches" }, file: "avatar_url" },
  {
    key: "graves", table: "grave_records", id: ["id"],
    refs: { person_id: "persons", caretaker_person_id: "persons", branch_head_person_id: "persons", partner_person_id: "persons", cemetery_id: "cemeteries" },
    required: ["person_id"], file: "panorama_url",
  },
  { key: "grave_events", table: "grave_events", id: ["id"], refs: { grave_id: "graves" }, required: ["grave_id"] },
  { key: "grave_photos", table: "grave_photos", id: ["id"], refs: { grave_id: "graves" }, required: ["grave_id"], file: "storage_path" },
  { key: "grave_tributes", table: "grave_tributes", id: ["id"], refs: { grave_id: "graves" }, required: ["grave_id"] },
  { key: "care_workers", table: "care_workers", id: ["id"], confidential: true },
  { key: "care_jobs", table: "care_jobs", id: ["id"], refs: { grave_id: "graves", worker_id: "care_workers" }, required: ["grave_id", "worker_id"], users: ["created_by"], confidential: true },
  { key: "care_reports", table: "care_reports", id: ["id"], refs: { job_id: "care_jobs" }, required: ["job_id"], files: "photos", confidential: true },
  {
    key: "family_events", table: "family_events", id: ["id"],
    refs: { organizer_person_id: "persons", branch_id: "branches" }, users: ["created_by"],
  },
  {
    key: "family_event_attendees", table: "family_event_attendees", id: ["event_id", "person_id"],
    refs: { event_id: "family_events", person_id: "persons" }, required: ["event_id", "person_id"],
  },
  { key: "family_event_photos", table: "family_event_photos", id: ["id"], refs: { event_id: "family_events" }, required: ["event_id"], file: "storage_path" },
  { key: "custom_events", table: "custom_events", id: ["id"], refs: { person_id: "persons", branch_id: "branches" } },
  { key: "person_photos", table: "person_photos", id: ["id"], refs: { person_id: "persons" }, required: ["person_id"], file: "storage_path" },
  { key: "stories", table: "stories", id: ["id"], refs: { person_id: "persons" }, required: ["person_id"], users: ["author_id"] },
  { key: "gallery_albums", table: "gallery_albums", id: ["id"], file: "cover_path" },
  { key: "gallery_items", table: "gallery_items", id: ["id"], refs: { album_id: "gallery_albums" }, file: "storage_path" },
];

/** Stored in person_details_private, but written next to the person in the file. */
export const PRIVATE_FIELDS = ["phone_number", "occupation", "current_residence"] as const;

/** A stored file inside a backup: independent of the address of the server. */
export const FILE_PREFIX = "storage://";
