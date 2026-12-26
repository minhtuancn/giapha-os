"use server";

import type { DatabaseAdapter } from "@/lib/db/types";
import {
  Relationship,
  Religion,
  MaritalStatus,
  PrivacyLevel,
  WorkHistoryEntry,
  EducationHistoryEntry,
} from "@/types";
import { getActiveFamilyDb, getActiveFamilyId, getFamilyPermissions } from "@/utils/auth/family-access";
import { revalidatePath } from "next/cache";

// ─── Types ────────────────────────────────────────────────────────────────────

/**
 * Payload shape cho file backup JSON.
 * Các field DB-managed (created_at, updated_at) được giữ để tham khảo
 * nhưng sẽ bị loại bỏ khi import lại.
 */
interface PersonExport {
  id: string;
  full_name: string;
  gender: "male" | "female" | "other";
  birth_year: number | null;
  birth_month: number | null;
  birth_day: number | null;
  death_year: number | null;
  death_month: number | null;
  death_day: number | null;
  is_deceased: boolean;
  is_in_law: boolean;
  birth_order: number | null;
  generation: number | null;
  other_names: string | null;
  avatar_url: string | null;
  note: string | null;

  // Lunar date components
  lunar_birth_month: number | null;
  lunar_birth_day: number | null;
  lunar_death_month: number | null;
  lunar_death_day: number | null;

  // Core fields
  place_of_birth: string | null;

  // Extended profile
  birth_name?: string | null;
  common_name?: string | null;
  saint_name?: string | null;
  religion?: Religion | null;
  religious_title?: string | null;
  civil_title?: string | null;
  career_description?: string | null;
  work_history?: WorkHistoryEntry[] | null;
  education_history?: EducationHistoryEntry[] | null;
  awards?: string | null;
  marital_status?: MaritalStatus | null;

  // Privacy
  privacy_level?: PrivacyLevel | null;

  // Branch
  branch_id?: string | null;

  // National ID
  national_id?: string | null;
  national_id_verified?: boolean;

  // Extended fields (v1.9.3)
  occupation_detail?: string | null;
  company?: string | null;
  position?: string | null;
  education_level?: string | null;
  school_name?: string | null;
  achievements?: string[] | null;
  hobbies?: string | null;
  last_words?: string | null;
  social_links?: { facebook?: string; zalo?: string; tiktok?: string } | null;
  address?: string | null;
  email?: string | null;

  // Private fields
  phone_number?: string | null;
  occupation?: string | null;
  current_residence?: string | null;

  // DB-managed fields (kept in export for traceability, stripped on import)
  created_at?: string;
  updated_at?: string;
}

interface RelationshipExport {
  id?: string;
  type: string;
  person_a: string;
  person_b: string;
  note?: string | null;
  marriage_order?: number | null;
  marriage_start_year?: number | null;
  marriage_end_year?: number | null;
  created_at?: string;
  updated_at?: string;
}

interface GraveExport {
  id: string;
  person_id: string;
  burial_type: string | null;
  grave_status: string;
  remains_status: string;
  grave_type: string | null;
  cemetery_name: string | null;
  cemetery_address: string | null;
  gps_lat: number | null;
  gps_lng: number | null;
  cause_of_death: string | null;
  epitaph: string | null;
  caretaker_person_id: string | null;
  branch_head_person_id: string | null;
  panorama_url: string | null;
  public_memorial: boolean;
  created_at?: string;
  updated_at?: string;
}

interface GraveEventExport {
  id: string;
  grave_id: string;
  event_type: string;
  event_date: string | null;
  event_lunar_day: number | null;
  event_lunar_month: number | null;
  event_lunar_year: number | null;
  event_lunar_is_leap: boolean;
  notes: string | null;
  conducted_by: string | null;
  created_at?: string;
}

interface FamilyEventExport {
  id: string;
  title: string;
  event_type: string;
  event_date: string;
  location?: string | null;
  description?: string | null;
  organizer_person_id?: string | null;
  branch_id?: string | null;
  is_public: boolean;
  created_by?: string | null;
  created_at?: string;
}

/** v1 format (legacy) */
interface BackupPayloadV1 {
  version: number;
  timestamp: string;
  persons: PersonExport[];
  relationships: RelationshipExport[];
}

/** v2 format with graves and family events */
interface BackupPayload {
  version: string;
  exported_at: string;
  persons: PersonExport[];
  relationships: RelationshipExport[];
  graves: GraveExport[];
  grave_events: GraveEventExport[];
  family_events: FamilyEventExport[];
}

type ImportPayload = BackupPayload | BackupPayloadV1 | {
  persons: PersonExport[];
  relationships: Relationship[];
};

// ─── Validation ───────────────────────────────────────────────────────────────

const VALID_GENDERS = new Set(["male", "female", "other"]);
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Must match public.relationship_type_enum in schema.sql
const VALID_RELATIONSHIP_TYPES = new Set([
  "marriage", "biological_child", "adopted_child",
  "step_parent", "sibling", "half_sibling", "godparent",
]);

function isNullableInt(v: unknown): boolean {
  return v === null || (typeof v === "number" && Number.isInteger(v));
}

function validatePerson(p: unknown, index: number): string | null {
  if (typeof p !== "object" || p === null) return `persons[${index}]: không phải object`;
  const obj = p as Record<string, unknown>;

  if (typeof obj.id !== "string" || !UUID_REGEX.test(obj.id))
    return `persons[${index}]: id phải là UUID hợp lệ`;
  if (typeof obj.full_name !== "string" || obj.full_name.trim().length === 0)
    return `persons[${index}]: full_name không được rỗng`;
  if (obj.full_name.length > 255)
    return `persons[${index}]: full_name quá dài (tối đa 255 ký tự)`;
  if (typeof obj.gender !== "string" || !VALID_GENDERS.has(obj.gender))
    return `persons[${index}] "${obj.full_name}": gender phải là male/female/other`;
  if (!isNullableInt(obj.birth_year)) return `persons[${index}]: birth_year phải là số nguyên hoặc null`;
  if (!isNullableInt(obj.birth_month)) return `persons[${index}]: birth_month phải là số nguyên hoặc null`;
  if (!isNullableInt(obj.birth_day)) return `persons[${index}]: birth_day phải là số nguyên hoặc null`;
  if (!isNullableInt(obj.death_year)) return `persons[${index}]: death_year phải là số nguyên hoặc null`;
  if (!isNullableInt(obj.death_month)) return `persons[${index}]: death_month phải là số nguyên hoặc null`;
  if (!isNullableInt(obj.death_day)) return `persons[${index}]: death_day phải là số nguyên hoặc null`;

  const birthYear = obj.birth_year as number | null;
  const deathYear = obj.death_year as number | null;
  if (birthYear !== null && (birthYear < 1 || birthYear > 2100))
    return `persons[${index}]: birth_year ngoài phạm vi hợp lệ (1–2100)`;
  if (deathYear !== null && birthYear !== null && deathYear < birthYear)
    return `persons[${index}] "${obj.full_name}": death_year (${deathYear}) không thể nhỏ hơn birth_year (${birthYear})`;

  return null;
}

function validateRelationship(r: unknown, index: number, personIds: Set<string>): string | null {
  if (typeof r !== "object" || r === null) return `relationships[${index}]: không phải object`;
  const obj = r as Record<string, unknown>;

  if (typeof obj.type !== "string" || (!VALID_RELATIONSHIP_TYPES.has(obj.type) && !obj.type))
    return `relationships[${index}]: type không hợp lệ`;
  if (typeof obj.person_a !== "string" || !UUID_REGEX.test(obj.person_a))
    return `relationships[${index}]: person_a phải là UUID hợp lệ`;
  if (typeof obj.person_b !== "string" || !UUID_REGEX.test(obj.person_b))
    return `relationships[${index}]: person_b phải là UUID hợp lệ`;
  if (obj.person_a === obj.person_b)
    return `relationships[${index}]: person_a và person_b không được giống nhau`;
  if (!personIds.has(obj.person_a as string))
    return `relationships[${index}]: person_a (${obj.person_a}) không tồn tại trong danh sách persons`;
  if (!personIds.has(obj.person_b as string))
    return `relationships[${index}]: person_b (${obj.person_b}) không tồn tại trong danh sách persons`;

  return null;
}

/** Validate import payload structure and data integrity. Returns error string or null. */
function validateImportPayload(payload: unknown): string | null {
  if (typeof payload !== "object" || payload === null)
    return "Dữ liệu không hợp lệ: phải là object JSON.";

  const obj = payload as Record<string, unknown>;

  if (!Array.isArray(obj.persons))
    return "Dữ liệu không hợp lệ: thiếu mảng persons.";
  if (!Array.isArray(obj.relationships))
    return "Dữ liệu không hợp lệ: thiếu mảng relationships.";
  if (obj.persons.length === 0)
    return "File backup trống — không có thành viên nào để phục hồi.";
  if (obj.persons.length > 50_000)
    return `Quá nhiều bản ghi persons (${obj.persons.length}). Tối đa 50,000.`;
  if (obj.relationships.length > 200_000)
    return `Quá nhiều bản ghi relationships (${obj.relationships.length}). Tối đa 200,000.`;

  // Validate persons
  for (let i = 0; i < obj.persons.length; i++) {
    const err = validatePerson(obj.persons[i], i);
    if (err) return err;
  }

  // Check for duplicate IDs
  const personIds = new Set<string>();
  for (const p of obj.persons as Array<{ id: string }>) {
    if (personIds.has(p.id)) return `persons: trùng id "${p.id}"`;
    personIds.add(p.id);
  }

  // Validate relationships (referential integrity check)
  for (let i = 0; i < obj.relationships.length; i++) {
    const err = validateRelationship(obj.relationships[i], i, personIds);
    if (err) return err;
  }

  return null;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Stored in person_details_private, not in persons. */
const PRIVATE_FIELDS = ["phone_number", "occupation", "current_residence"] as const;

// Các field được phép insert vào bảng persons (loại bỏ created_at/updated_at)
function sanitizePerson(
  p: PersonExport,
): Omit<PersonExport, "created_at" | "updated_at" | "national_id_verified" | (typeof PRIVATE_FIELDS)[number]> {
  return {
    id: p.id,
    full_name: p.full_name,
    gender: p.gender,
    birth_year: p.birth_year ?? null,
    birth_month: p.birth_month ?? null,
    birth_day: p.birth_day ?? null,
    death_year: p.death_year ?? null,
    death_month: p.death_month ?? null,
    death_day: p.death_day ?? null,
    is_deceased: p.is_deceased ?? false,
    is_in_law: p.is_in_law ?? false,
    birth_order: p.birth_order ?? null,
    generation: p.generation ?? null,
    other_names: p.other_names ?? null,
    avatar_url: p.avatar_url ?? null,
    note: p.note ?? null,

    // Lunar dates
    lunar_birth_month: p.lunar_birth_month ?? null,
    lunar_birth_day: p.lunar_birth_day ?? null,
    lunar_death_month: p.lunar_death_month ?? null,
    lunar_death_day: p.lunar_death_day ?? null,

    // Core
    place_of_birth: p.place_of_birth ?? null,

    // Extended profile
    birth_name: p.birth_name ?? null,
    common_name: p.common_name ?? null,
    saint_name: p.saint_name ?? null,
    religion: p.religion ?? null,
    religious_title: p.religious_title ?? null,
    civil_title: p.civil_title ?? null,
    career_description: p.career_description ?? null,
    work_history: p.work_history ?? null,
    education_history: p.education_history ?? null,
    awards: p.awards ?? null,
    marital_status: p.marital_status ?? null,

    // Privacy & branch
    privacy_level: p.privacy_level ?? null,
    branch_id: p.branch_id ?? null,

    // National ID
    national_id: p.national_id ?? null,

    // Extended fields (v1.9.3)
    occupation_detail: p.occupation_detail ?? null,
    company: p.company ?? null,
    position: p.position ?? null,
    education_level: p.education_level ?? null,
    school_name: p.school_name ?? null,
    achievements: p.achievements ?? null,
    hobbies: p.hobbies ?? null,
    last_words: p.last_words ?? null,
    social_links: p.social_links ?? null,
    address: p.address ?? null,
    email: p.email ?? null,
  };
}

function sanitizeRelationship(
  r: RelationshipExport,
): Omit<RelationshipExport, "id" | "created_at" | "updated_at"> {
  return {
    type: r.type,
    person_a: r.person_a,
    person_b: r.person_b,
    note: r.note ?? null,
    marriage_order: r.marriage_order ?? null,
    marriage_start_year: r.marriage_start_year ?? null,
    marriage_end_year: r.marriage_end_year ?? null,
  };
}

function sanitizeGrave(
  g: GraveExport,
): Omit<GraveExport, "created_at" | "updated_at"> {
  return {
    id: g.id,
    person_id: g.person_id,
    burial_type: g.burial_type ?? null,
    grave_status: g.grave_status,
    remains_status: g.remains_status,
    grave_type: g.grave_type ?? null,
    cemetery_name: g.cemetery_name ?? null,
    cemetery_address: g.cemetery_address ?? null,
    gps_lat: g.gps_lat ?? null,
    gps_lng: g.gps_lng ?? null,
    cause_of_death: g.cause_of_death ?? null,
    epitaph: g.epitaph ?? null,
    caretaker_person_id: g.caretaker_person_id ?? null,
    branch_head_person_id: g.branch_head_person_id ?? null,
    panorama_url: g.panorama_url ?? null,
    public_memorial: g.public_memorial ?? false,
  };
}

function sanitizeGraveEvent(
  ge: GraveEventExport,
): Omit<GraveEventExport, "created_at"> {
  return {
    id: ge.id,
    grave_id: ge.grave_id,
    event_type: ge.event_type,
    event_date: ge.event_date ?? null,
    event_lunar_day: ge.event_lunar_day ?? null,
    event_lunar_month: ge.event_lunar_month ?? null,
    event_lunar_year: ge.event_lunar_year ?? null,
    event_lunar_is_leap: ge.event_lunar_is_leap ?? false,
    notes: ge.notes ?? null,
    conducted_by: ge.conducted_by ?? null,
  };
}

function sanitizeFamilyEvent(
  fe: FamilyEventExport,
): Omit<FamilyEventExport, "created_at"> {
  return {
    id: fe.id,
    title: fe.title,
    event_type: fe.event_type,
    event_date: fe.event_date,
    location: fe.location ?? null,
    description: fe.description ?? null,
    organizer_person_id: fe.organizer_person_id ?? null,
    branch_id: fe.branch_id ?? null,
    is_public: fe.is_public ?? true,
    created_by: fe.created_by ?? null,
  };
}

// ─── Export ───────────────────────────────────────────────────────────────────

export async function exportData(
  exportRootId?: string,
): Promise<BackupPayload | { error: string }> {
  const { isAdmin } = await getFamilyPermissions();
  if (!isAdmin) {
    return { error: "Từ chối truy cập. Chỉ admin mới có quyền này." };
  }

  const db = await getActiveFamilyDb();

  // Fetch all of the family's persons and relationships first to perform traversal in memory.
  // This is safe since typical family trees are < 10,000 nodes, easily fitting in memory.
  const [personsResult, relsResult, gravesResult, graveEventsResult, familyEventsResult, privateResult] =
    await Promise.all([
      db.from("persons").select("*").order("created_at", { ascending: true }).execute(),
      db.from("relationships").select("*").order("created_at", { ascending: true }).execute(),
      db.from("grave_records").select("*").order("created_at", { ascending: true }).execute(),
      db.from("grave_events").select("*").order("created_at", { ascending: true }).execute(),
      db.from("family_events").select("*").order("created_at", { ascending: true }).execute(),
      db.from("person_details_private").select("person_id, phone_number, occupation, current_residence").execute(),
    ]);

  if (personsResult.error)
    return { error: "Lỗi tải dữ liệu persons: " + personsResult.error };

  if (relsResult.error)
    return {
      error: "Lỗi tải dữ liệu relationships: " + relsResult.error,
    };

  if (gravesResult.error)
    return { error: "Lỗi tải dữ liệu grave_records: " + gravesResult.error };

  if (graveEventsResult.error)
    return { error: "Lỗi tải dữ liệu grave_events: " + graveEventsResult.error };

  if (familyEventsResult.error)
    return { error: "Lỗi tải dữ liệu family_events: " + familyEventsResult.error };

  if (privateResult.error)
    return { error: "Lỗi tải thông tin riêng: " + privateResult.error };

  const privateById = new Map(
    ((privateResult.data ?? []) as ({ person_id: string } & Pick<PersonExport, (typeof PRIVATE_FIELDS)[number]>)[]).map(
      ({ person_id, ...details }) => [person_id, details],
    ),
  );
  let exportPersons = ((personsResult.data ?? []) as PersonExport[]).map((person) => ({
    ...person,
    ...privateById.get(person.id),
  }));
  let exportRels = (relsResult.data ?? []) as RelationshipExport[];
  let exportGraves = (gravesResult.data ?? []) as GraveExport[];
  let exportGraveEvents = (graveEventsResult.data ?? []) as GraveEventExport[];
  let exportFamilyEvents = (familyEventsResult.data ?? []) as FamilyEventExport[];

  // If a root person is selected, filter the export to only their subtree
  if (exportRootId && exportPersons.some((p) => p.id === exportRootId)) {
    const includedPersonIds = new Set<string>([exportRootId]);

    // 1. Traverse biological and adopted children recursively
    const findDescendants = (parentId: string) => {
      exportRels
        .filter(
          (r) =>
            (r.type === "biological_child" || r.type === "adopted_child" || r.type === "parent_child") &&
            r.person_a === parentId,
        )
        .forEach((r) => {
          if (!includedPersonIds.has(r.person_b)) {
            includedPersonIds.add(r.person_b);
            findDescendants(r.person_b);
          }
        });
    };
    findDescendants(exportRootId);

    // 2. Add spouses for everyone in the tree so far
    const descendantsArray = Array.from(includedPersonIds); // snapshot current members
    descendantsArray.forEach((personId) => {
      exportRels
        .filter(
          (r) =>
            (r.type === "marriage" || r.type === "spouse") &&
            (r.person_a === personId || r.person_b === personId),
        )
        .forEach((r) => {
          const spouseId = r.person_a === personId ? r.person_b : r.person_a;
          includedPersonIds.add(spouseId);
        });
    });

    // 3. Filter the payload
    exportPersons = exportPersons.filter((p) => includedPersonIds.has(p.id));
    exportRels = exportRels.filter(
      (r) =>
        includedPersonIds.has(r.person_a) && includedPersonIds.has(r.person_b),
    );

    // Filter graves and grave events to only included persons
    const includedGraveIds = new Set<string>();
    exportGraves = exportGraves.filter((g) => {
      const included = includedPersonIds.has(g.person_id);
      if (included) includedGraveIds.add(g.id);
      return included;
    });
    exportGraveEvents = exportGraveEvents.filter((ge) =>
      includedGraveIds.has(ge.grave_id),
    );

    // Filter family events to those linked to included persons or branches
    exportFamilyEvents = exportFamilyEvents.filter(
      (fe) =>
        !fe.organizer_person_id ||
        includedPersonIds.has(fe.organizer_person_id),
    );
  }

  return {
    version: "2.0",
    exported_at: new Date().toISOString(),
    persons: exportPersons,
    relationships: exportRels,
    graves: exportGraves,
    grave_events: exportGraveEvents,
    family_events: exportFamilyEvents,
  };
}

// ─── Import ───────────────────────────────────────────────────────────────────

/**
 * Replaces the active family's data with a backup. Runs in one transaction, so
 * a bad file leaves the existing data untouched.
 */
export async function importData(
  importPayload: ImportPayload,
) {
  const { isAdmin } = await getFamilyPermissions();
  const familyId = await getActiveFamilyId();
  if (!isAdmin || !familyId) {
    return { error: "Từ chối truy cập. Chỉ admin mới có quyền này." };
  }

  // Validate payload structure and data integrity before touching the database
  const validationError = validateImportPayload(importPayload);
  if (validationError) return { error: validationError };

  let imported;
  try {
    const db = await getActiveFamilyDb();
    imported = await db.transaction((tx) => replaceFamilyData(tx, importPayload));
  } catch (error) {
    console.error("Import failed, rolled back:", error);
    return { error: error instanceof Error ? error.message : "Lỗi khi nhập dữ liệu" };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/members");
  revalidatePath("/dashboard/data");

  return { success: true, imported };
}

async function replaceFamilyData(db: DatabaseAdapter, importPayload: ImportPayload) {
  // Detect if payload has v2 data (graves, family_events)
  const payload = importPayload as Record<string, unknown>;
  const hasGraves = Array.isArray(payload.graves) && (payload.graves as unknown[]).length > 0;
  const hasGraveEvents = Array.isArray(payload.grave_events) && (payload.grave_events as unknown[]).length > 0;
  const hasFamilyEvents = Array.isArray(payload.family_events) && (payload.family_events as unknown[]).length > 0;

  // 1. Xoá grave_events trước (FK constraint to grave_records)
  if (hasGraves || hasGraveEvents) {
    const delGraveEventsResult = await db
      .from("grave_events")
      .delete()
      .neq("id", "00000000-0000-0000-0000-000000000000")
      .execute();
    if (delGraveEventsResult.error)
      throw new Error("Lỗi khi xoá grave_events cũ: " + delGraveEventsResult.error);
  }

  // 2. Xoá grave_records (FK constraint to persons)
  if (hasGraves) {
    const delGravesResult = await db
      .from("grave_records")
      .delete()
      .neq("id", "00000000-0000-0000-0000-000000000000")
      .execute();
    if (delGravesResult.error)
      throw new Error("Lỗi khi xoá grave_records cũ: " + delGravesResult.error);
  }

  // 3. Xoá family_events
  if (hasFamilyEvents) {
    const delFamilyEventsResult = await db
      .from("family_events")
      .delete()
      .neq("id", "00000000-0000-0000-0000-000000000000")
      .execute();
    if (delFamilyEventsResult.error)
      throw new Error("Lỗi khi xoá family_events cũ: " + delFamilyEventsResult.error);
  }

  // 4. Xoá relationships trước (FK constraint)
  const delRelResult = await db
    .from("relationships")
    .delete()
    .neq("id", "00000000-0000-0000-0000-000000000000")
    .execute();

  if (delRelResult.error)
    throw new Error("Lỗi khi xoá relationships cũ: " + delRelResult.error);

  // 5. Remove only the people missing from the backup. Deleting everyone would
  // cascade to photos, private details, stories and personal events, none of
  // which are part of the file.
  const CHUNK = 200;
  // Branches are not part of a backup, so one may have been deleted since.
  const branchRows = await db.from("branches").select("id").execute();
  if (branchRows.error) throw new Error("Lỗi khi đọc branches hiện tại: " + branchRows.error);
  const branchIds = new Set(((branchRows.data ?? []) as { id: string }[]).map(({ id }) => id));
  const knownBranch = (id?: string | null) => (id && branchIds.has(id) ? id : null);
  const persons = importPayload.persons.map((person) => {
    const row = sanitizePerson(person);
    return { ...row, branch_id: knownBranch(row.branch_id) };
  });
  const kept = new Set(persons.map((person) => person.id));
  const current = await db.from("persons").select("id").execute();
  if (current.error) throw new Error("Lỗi khi đọc persons hiện tại: " + current.error);
  const removed = ((current.data ?? []) as { id: string }[]).map(({ id }) => id).filter((id) => !kept.has(id));
  for (let i = 0; i < removed.length; i += CHUNK) {
    const { error } = await db.from("persons").delete().in("id", removed.slice(i, i + CHUNK)).execute();
    if (error) throw new Error("Lỗi khi xoá persons cũ: " + error);
  }

  // 6. Restore persons (sanitized — chỉ giữ các field schema hiện tại)
  for (let i = 0; i < persons.length; i += CHUNK) {
    const chunk = persons.slice(i, i + CHUNK);
    const { error } = await db.from("persons").upsert(chunk, { onConflict: "id" }).execute();
    if (error) throw new Error(`Lỗi khi import persons (chunk ${i / CHUNK + 1}): ${error}`);
  }

  const privateDetails = importPayload.persons
    .filter((person) => PRIVATE_FIELDS.some((field) => person[field]))
    .map((person) => ({
      person_id: person.id,
      ...Object.fromEntries(PRIVATE_FIELDS.map((field) => [field, person[field] ?? null])),
    }));
  for (let i = 0; i < privateDetails.length; i += CHUNK) {
    const { error } = await db
      .from("person_details_private")
      .upsert(privateDetails.slice(i, i + CHUNK), { onConflict: "person_id" })
      .execute();
    if (error) throw new Error("Lỗi khi import thông tin riêng: " + error);
  }

  // 7. Insert relationships (stripped of id/created_at to avoid conflicts)
  const relationships = importPayload.relationships.map(sanitizeRelationship);

  for (let i = 0; i < relationships.length; i += CHUNK) {
    const chunk = relationships.slice(i, i + CHUNK);
    const insertResult = await db.from("relationships").insert(chunk).execute();
    if (insertResult.error)
      throw new Error(`Lỗi khi import relationships (chunk ${i / CHUNK + 1}): ${insertResult.error}`);
  }

  // 8. Insert grave_records (v2 format)
  let gravesCount = 0;
  if (hasGraves) {
    const graves = (payload.graves as GraveExport[]).map(sanitizeGrave);
    gravesCount = graves.length;
    for (let i = 0; i < graves.length; i += CHUNK) {
      const chunk = graves.slice(i, i + CHUNK);
      const insertResult = await db.from("grave_records").insert(chunk).execute();
      if (insertResult.error)
        throw new Error(`Lỗi khi import grave_records (chunk ${i / CHUNK + 1}): ${insertResult.error}`);
    }
  }

  // 9. Insert grave_events (v2 format)
  let graveEventsCount = 0;
  if (hasGraveEvents) {
    const graveEvents = (payload.grave_events as GraveEventExport[]).map(sanitizeGraveEvent);
    graveEventsCount = graveEvents.length;
    for (let i = 0; i < graveEvents.length; i += CHUNK) {
      const chunk = graveEvents.slice(i, i + CHUNK);
      const insertResult = await db.from("grave_events").insert(chunk).execute();
      if (insertResult.error)
        throw new Error(`Lỗi khi import grave_events (chunk ${i / CHUNK + 1}): ${insertResult.error}`);
    }
  }

  // 10. Insert family_events (v2 format)
  let familyEventsCount = 0;
  if (hasFamilyEvents) {
    const familyEvents = (payload.family_events as FamilyEventExport[]).map((event) => {
      const row = sanitizeFamilyEvent(event);
      return { ...row, branch_id: knownBranch(row.branch_id) };
    });
    familyEventsCount = familyEvents.length;
    for (let i = 0; i < familyEvents.length; i += CHUNK) {
      const chunk = familyEvents.slice(i, i + CHUNK);
      const insertResult = await db.from("family_events").insert(chunk).execute();
      if (insertResult.error)
        throw new Error(`Lỗi khi import family_events (chunk ${i / CHUNK + 1}): ${insertResult.error}`);
    }
  }

  return {
    persons: persons.length,
    relationships: relationships.length,
    graves: gravesCount,
    grave_events: graveEventsCount,
    family_events: familyEventsCount,
  };
}
