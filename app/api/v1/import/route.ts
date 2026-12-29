import { completeDates } from "@/utils/completeDates";
import { NextRequest, NextResponse } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { tenantScope } from "@/utils/api/permissions";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";

interface ImportPerson {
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
}

interface ImportRelationship {
  person_a_id?: string | null;
  person_b_id?: string | null;
  person_a_name?: string;
  person_b_name?: string;
  type: string;
}

interface ImportData {
  persons: ImportPerson[];
  relationships: ImportRelationship[];
}

export async function OPTIONS(request: NextRequest) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "POST, OPTIONS") });
}

export async function POST(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: getCorsHeaders(request, "POST, OPTIONS") });
  }
  if (!["owner", "admin", "editor"].includes(auth.userRole ?? "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403, headers: getCorsHeaders(request, "POST, OPTIONS") });
  }

  try {
    const body: ImportData = await request.json();
    const db = getDb(tenantScope(auth));

    if (!Array.isArray(body.persons)) {
      return NextResponse.json({ error: "persons array is required" }, { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") });
    }

    const results = {
      personsImported: 0,
      relationshipsImported: 0,
      errors: [] as string[],
    };

    // Import persons
    for (const person of body.persons) {
      if (!person.full_name || !person.gender) {
        results.errors.push(`Skipped person: missing full_name or gender`);
        continue;
      }
      const { error } = await db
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
        }))
        .execute();

      if (error) {
        results.errors.push(`Error importing ${person.full_name}: ${error}`);
      } else {
        results.personsImported++;
      }
    }

    // Import relationships
    if (Array.isArray(body.relationships)) {
      for (const rel of body.relationships) {
        if (!rel.person_a_id || !rel.person_b_id) {
          results.errors.push(`Skipped relationship: missing person_a_id or person_b_id`);
          continue;
        }
        const { error } = await db
          .from("relationships")
          .insert({
            person_a: rel.person_a_id,
            person_b: rel.person_b_id,
            type: rel.type,
          })
          .execute();

        if (error) {
          results.errors.push(`Error importing relationship: ${error}`);
        } else {
          results.relationshipsImported++;
        }
      }
    }

    return NextResponse.json(results, {
      status: 200,
      headers: getCorsHeaders(request, "POST, OPTIONS"),
    });
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload", code: "PARSE_ERROR" },
      { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") },
    );
  }
}
