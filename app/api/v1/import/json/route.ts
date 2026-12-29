/**
 * POST /api/v1/import/json
 *
 * Round-trip JSON import import with dry-run preview, ID mapping, and conflict resolution.
 *
 * Modes:
 *  - dryRun=true  → returns preview (conflicts, new items, ID mappings) without writing.
 *  - dryRun=false → applies import with the chosen conflictMode.
 *
 * Conflict modes (via query ?mode=skip|overwrite|duplicate):
 *  - skip       : keep existing record, ignore the incoming one (default)
 *  - overwrite : update existing record with incoming data
 *  - duplicate : always insert as a new record (new ID assigned)
 */
import { completeDates } from "@/utils/completeDates";
import { NextRequest, NextResponse } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { tenantScope } from "@/utils/api/permissions";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import type { Person } from "@/types";

interface ImportPerson {
  id?: string;
  full_name: string;
  gender: string;
  birth_year?: number | null;
  birth_month?: number | null;
  birth_day?: number | null;
  death_year?: number | null;
  death_month?: number | null;
  death_day?: number | null;
  generation?: number | null;
  birth_order?: number | null;
  is_deceased?: boolean;
  note?: string | null;
  branch_id?: string | null;
  // Raw export fields (may exist from version 2.0)
  birth_order_int?: number | null;
  generation_int?: number | null;
}

interface ImportRelationship {
  id?: string;
  person_a_id?: string;
  person_b_id?: string;
  person_a?: string; // old server ID
  person_b?: string; // old server ID
  type: string;
}

interface ImportData {
  version?: string;
  persons: ImportPerson[];
  relationships: ImportRelationship[];
  // v1.x export compatibility
  graves?: unknown[];
  grave_events?: unknown[];
  family_events?: unknown[];
}

type ConflictMode = "skip" | "overwrite" | "duplicate";
type DryRunResult = {
  conflicts: Array<{
    originalId: string;
    importedName: string;
    existingName: string;
    type: "name" | "duplicate_name";
  }>;
  newPersons: ImportPerson[];
  idMappings: Array<{ oldId: string; newId: string; name: string }>;
  statistics: {
    totalPersons: number;
    totalRelationships: number;
    conflicts: number;
    newPersons: number;
    newRelationships: number;
  };
};

function parseConflictMode(mode: string | null): ConflictMode {
  if (mode === "overwrite" || mode === "duplicate") return mode;
  return "skip";
}

function normalizePerson(p: Partial<ImportPerson>): ImportPerson {
  return {
    id: p.id,
    full_name: p.full_name ?? "",
    gender: p.gender ?? "",
    birth_year: p.birth_year ?? null,
    birth_month: p.birth_month ?? null,
    birth_day: p.birth_day ?? null,
    death_year: p.death_year ?? null,
    death_month: p.death_month ?? null,
    death_day: p.death_day ?? null,
    generation: p.generation ?? p.generation_int ?? null,
    birth_order: p.birth_order ?? p.birth_order_int ?? null,
    is_deceased: p.is_deceased,
    note: p.note ?? null,
    branch_id: p.branch_id ?? null,
  };
}

/**
 * Match incoming persons against existing records.
 * Match by: original `id` (server-generated UUID from export), or by
 * (full_name + birth_year) as a fallback for v1.x exports without IDs.
 */
async function getAuthorizedBranchIds(
  db: Awaited<ReturnType<typeof getDb>>,
  familyId: string,
): Promise<Set<string>> {
  const { data: branches, error } = await db
    .from("branches")
    .select("id")
    .eq("family_id", familyId)
    .execute();

  if (error) throw new Error("Unable to verify family branches");
  return new Set((branches ?? []).map((branch) => branch.id));
}

async function buildMatchMap(
  incoming: ImportPerson[],
  db: Awaited<ReturnType<typeof getDb>>,
  authorizedBranchIds: Set<string>,
): Promise<Map<number, { id: string; person: Person } | null>> {
  const map = new Map<number, { id: string; person: Person } | null>();

  const existingRes = await db.from("persons").select("*").in("branch_id", [...authorizedBranchIds]).execute();
  const existingById = new Map<string, Person>();
  for (const p of existingRes.data ?? []) {
    existingById.set(p.id, p as Person);
  }

  // Index by normalized name + birth year for v1.x exports
  const existingByName = new Map<string, Person>();
  for (const p of existingById.values()) {
    const key = `${p.full_name.toLowerCase().trim()}|${p.birth_year ?? ""}`;
    existingByName.set(key, p);
  }

  for (let i = 0; i < incoming.length; i++) {
    const person = incoming[i];
    // 1. Try exact ID match (v2.0 exports)
    if (person.id && existingById.has(person.id)) {
      map.set(i, { id: person.id, person: existingById.get(person.id)! });
      continue;
    }

    // 2. Try name+year match (v1.x compatibility)
    const nameKey = `${person.full_name.toLowerCase().trim()}|${person.birth_year ?? ""}`;
    if (existingByName.has(nameKey)) {
      const matched = existingByName.get(nameKey)!;
      map.set(i, { id: matched.id, person: matched });
      continue;
    }

    // 3. No match — will be created
    map.set(i, null);
  }

  return map;
}

function validatePersonBranches(persons: ImportPerson[], authorizedBranchIds: Set<string>): string | null {
  for (const person of persons) {
    if (!person.branch_id || !authorizedBranchIds.has(person.branch_id)) {
      return `Person ${person.full_name} references a branch outside the active family`;
    }
  }
  return null;
}

async function doDryRun(
  body: ImportData,
  db: Awaited<ReturnType<typeof getDb>>,
  authorizedBranchIds: Set<string>,
): Promise<DryRunResult> {
  const persons = (body.persons ?? []).map(normalizePerson);
  const relationships = body.relationships ?? [];

  const matchMap = await buildMatchMap(persons, db, authorizedBranchIds);

  const conflicts: DryRunResult["conflicts"] = [];
  const newPersons: ImportPerson[] = [];
  const idMappings: DryRunResult["idMappings"] = [];

  let idx = 0;
  for (const person of persons) {
    const matched = matchMap.get(idx)!;
    if (matched) {
      const existing = matched.person;
      const nameMatch = existing.full_name.toLowerCase() === person.full_name.toLowerCase().trim();
      conflicts.push({
        originalId: person.id ?? `name:${person.full_name}`,
        importedName: person.full_name,
        existingName: existing.full_name,
        type: nameMatch ? "duplicate_name" : "name",
      });
      idMappings.push({
        oldId: person.id ?? `name:${person.full_name}`,
        newId: existing.id,
        name: person.full_name,
      });
    } else {
      newPersons.push(person);
      idMappings.push({
        oldId: person.id ?? `new:${person.full_name}`,
        newId: `(sẽ tạo mới)`,
        name: person.full_name,
      });
    }
    idx++;
  }

  // Map relationship person IDs
  const relMappings = new Map<string, string>();
  for (const m of idMappings) {
    relMappings.set(m.oldId, m.newId);
  }

  const newRelationships = relationships.filter((r) => {
    const aId = r.person_a_id ?? relMappings.get(r.person_a ?? "") ?? "";
    const bId = r.person_b_id ?? relMappings.get(r.person_b ?? "") ?? "";
    return aId && bId && (aId.startsWith("(sẽ tạo") || bId.startsWith("(sẽ tạo"));
  });

  return {
    conflicts,
    newPersons,
    idMappings,
    statistics: {
      totalPersons: persons.length,
      totalRelationships: relationships.length,
      conflicts: conflicts.length,
      newPersons: newPersons.length,
      newRelationships: newRelationships.length,
    },
  };
}

async function doImport(
  body: ImportData,
  mode: ConflictMode,
  db: Awaited<ReturnType<typeof getDb>>,
  authorizedBranchIds: Set<string>,
): Promise<{ personsImported: number; relationshipsImported: number; errors: string[] }> {
  const persons = (body.persons ?? []).map(normalizePerson);
  const relationships = body.relationships ?? [];

  const matchMap = await buildMatchMap(persons, db, authorizedBranchIds);
  const idRemap = new Map<string, string>(); // oldId → newId (server UUID)
  const localIdCounter = { n: 0 };
  const genId = () => `import_${Date.now()}_${++localIdCounter.n}`;

  const results = {
    personsImported: 0,
    relationshipsImported: 0,
    errors: [] as string[],
  };

  // ── Import persons ─────────────────────────────────────────────────────────
  let idx = 0;
  for (const person of persons) {
    const matched = matchMap.get(idx)!;

    if (matched) {
      if (mode === "skip") {
        idRemap.set(person.id ?? genId(), matched.id);
        // Also register under original ID if present
        if (person.id) idRemap.set(person.id, matched.id);
        idx++;
        continue;
      }
      if (mode === "overwrite") {
        const { error } = await db
          .from("persons")
          .update(completeDates({
            full_name: person.full_name,
            gender: person.gender,
            birth_year: person.birth_year ?? null,
            birth_month: person.birth_month ?? null,
            birth_day: person.birth_day ?? null,
            death_year: person.death_year ?? null,
            death_month: person.death_month ?? null,
            death_day: person.death_day ?? null,
            generation: person.generation ?? null,
            birth_order: person.birth_order ?? null,
            is_deceased: person.is_deceased,
            note: person.note ?? null,
            branch_id: person.branch_id ?? null,
          }))
          .eq("id", matched.id)
          .execute();

        if (error) {
          results.errors.push(`Error updating ${person.full_name}: ${error}`);
        } else {
          results.personsImported++;
        }
        idRemap.set(person.id ?? genId(), matched.id);
        if (person.id) idRemap.set(person.id, matched.id);
        idx++;
        continue;
      }
      // duplicate — fall through to insert
    }

    // Insert as new
    const { data: inserted, error } = await db
      .from("persons")
      .insert(completeDates({
        full_name: person.full_name,
        gender: person.gender,
        birth_year: person.birth_year ?? null,
        birth_month: person.birth_month ?? null,
        birth_day: person.birth_day ?? null,
        death_year: person.death_year ?? null,
        death_month: person.death_month ?? null,
        death_day: person.death_day ?? null,
        generation: person.generation ?? null,
        birth_order: person.birth_order ?? null,
        is_deceased: person.is_deceased,
        note: person.note ?? null,
        branch_id: person.branch_id ?? null,
      }))
      .select("id")
      .execute();

    if (error) {
      results.errors.push(`Error inserting ${person.full_name}: ${error}`);
    } else {
      const newId = (inserted as Array<{ id: string }>)?.[0]?.id ?? genId();
      idRemap.set(person.id ?? genId(), newId);
      if (person.id) idRemap.set(person.id, newId);
      results.personsImported++;
    }
    idx++;
  }

  // ── Import relationships ────────────────────────────────────────────────────
  for (const rel of relationships) {
    const aId =
      idRemap.get(rel.person_a_id ?? "") ??
      idRemap.get(rel.person_a ?? "") ??
      "";
    const bId =
      idRemap.get(rel.person_b_id ?? "") ??
      idRemap.get(rel.person_b ?? "") ??
      "";

    if (!aId || !bId) {
      results.errors.push(
        `Skipped relationship: could not resolve person IDs (${rel.person_a ?? rel.person_a_id} → ${rel.person_b ?? rel.person_b_id})`,
      );
      continue;
    }

    const { error } = await db
      .from("relationships")
      .insert({ person_a: aId, person_b: bId, type: rel.type })
      .execute();

    if (error) {
      results.errors.push(`Error inserting relationship: ${error}`);
    } else {
      results.relationshipsImported++;
    }
  }

  return results;
}

// ── Route handlers ─────────────────────────────────────────────────────────────

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: getCorsHeaders(req, "POST, OPTIONS"),
  });
}

export async function POST(req: NextRequest) {
  const auth = await verifyAuth(req);
  if (!auth.valid) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: getCorsHeaders(req, "POST, OPTIONS") },
    );
  }
  if (!["owner", "admin", "editor"].includes(auth.userRole ?? "") || !auth.familyId) {
    return NextResponse.json(
      { error: "Forbidden" },
      { status: 403, headers: getCorsHeaders(req, "POST, OPTIONS") },
    );
  }

  const searchParams = req.nextUrl?.searchParams ?? new URL(req.url).searchParams;
  const dryRun = searchParams.get("dryRun") === "true";
  const mode = parseConflictMode(searchParams.get("mode"));

  if (dryRun && mode !== "skip") {
    return NextResponse.json(
      { error: "mode parameter is ignored when dryRun=true. Use ?mode=skip for preview." },
      { status: 400, headers: getCorsHeaders(req, "POST, OPTIONS") },
    );
  }

  let body: ImportData;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload", code: "PARSE_ERROR" },
      { status: 400, headers: getCorsHeaders(req, "POST, OPTIONS") },
    );
  }

  if (!Array.isArray(body.persons)) {
    return NextResponse.json(
      { error: "persons array is required" },
      { status: 400, headers: getCorsHeaders(req, "POST, OPTIONS") },
    );
  }

  try {
    const db = getDb(tenantScope(auth));
    const persons = (body.persons ?? []).map(normalizePerson);
    const authorizedBranchIds = await getAuthorizedBranchIds(db, auth.familyId);
    const branchError = validatePersonBranches(persons, authorizedBranchIds);
    if (branchError) {
      return NextResponse.json(
        { error: branchError, code: "INVALID_BRANCH" },
        { status: 400, headers: getCorsHeaders(req, "POST, OPTIONS") },
      );
    }

    if (dryRun) {
      const preview = await doDryRun(body, db, authorizedBranchIds);
      return NextResponse.json(preview, {
        headers: getCorsHeaders(req, "POST, OPTIONS") as Record<string, string>,
      });
    }

    const result = await doImport(body, mode, db, authorizedBranchIds);
    return NextResponse.json(result, {
      status: 200,
      headers: getCorsHeaders(req, "POST, OPTIONS") as Record<string, string>,
    });
  } catch (err) {
    console.error("[import/json] Unexpected error:", err);
    return NextResponse.json(
      { error: "Internal server error", code: "INTERNAL_ERROR" },
      { status: 500, headers: getCorsHeaders(req, "POST, OPTIONS") },
    );
  }
}