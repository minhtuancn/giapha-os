import { NextRequest, NextResponse } from 'next/server'
import { verifyAuth } from "@/utils/api/auth"
import { getDb } from "@/lib/db"
import { getCorsHeaders } from "@/utils/api/cors"

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "GET, POST, OPTIONS") })
}

export async function GET(request: NextRequest) {
  const headerFamilyId = request.headers ? request.headers.get("x-family-id") || undefined : undefined;
  const auth = await verifyAuth(request)
  if (!auth.valid) {
    return NextResponse.json(
      { error: auth.error ?? "Unauthorized", code: "UNAUTHORIZED" },
      { status: 401, headers: getCorsHeaders(request, "GET, POST, OPTIONS") }
    )
  }

  const familyId = headerFamilyId || request.nextUrl.searchParams.get('family_id');
  if (!familyId) {
    return NextResponse.json(
      { error: 'family_id required', code: "MISSING_FAMILY_ID" },
      { status: 400, headers: getCorsHeaders(request, "GET, POST, OPTIONS") }
    )
  }

  // Verify user belongs to this family
  if (auth.familyId && auth.familyId !== familyId) {
    return NextResponse.json(
      { error: "Access denied to this family", code: "FORBIDDEN" },
      { status: 403, headers: getCorsHeaders(request, "GET, POST, OPTIONS") }
    )
  }

  const db = getDb(familyId)
  const { data, error } = await db
    .from('gallery_items')
    .select('*')
    .eq('family_id', familyId)
    .order('created_at', { ascending: false })
    .execute()

  if (error) return NextResponse.json({ error }, { status: 500, headers: getCorsHeaders(request, "GET, POST, OPTIONS") })
  return NextResponse.json({ data }, { headers: getCorsHeaders(request, "GET, POST, OPTIONS") })
}

export async function POST(request: NextRequest) {
  const familyId = request.headers ? request.headers.get("x-family-id") || undefined : undefined;
  const auth = await verifyAuth(request)
  if (!auth.valid) {
    return NextResponse.json(
      { error: auth.error ?? "Unauthorized", code: "UNAUTHORIZED" },
      { status: 401, headers: getCorsHeaders(request, "GET, POST, OPTIONS") }
    )
  }

  try {
    const body = await request.json()
    if (!body.family_id || !body.storage_path || !body.filename) {
      return NextResponse.json(
        { error: 'family_id, storage_path, filename required', code: "MISSING_FIELDS" },
        { status: 400, headers: getCorsHeaders(request, "GET, POST, OPTIONS") }
      )
    }

    // Verify user belongs to this family
    if (auth.familyId && auth.familyId !== body.family_id) {
      return NextResponse.json(
        { error: "Access denied to this family", code: "FORBIDDEN" },
        { status: 403, headers: getCorsHeaders(request, "GET, POST, OPTIONS") }
      )
    }

    const db = getDb(familyId)
    const { data, error } = await db
      .from('gallery_items')
      .insert({
        family_id: body.family_id,
        uploaded_by: auth.userId,
        title: body.title || '',
        description: body.description || '',
        filename: body.filename,
        storage_path: body.storage_path,
        mime_type: body.mime_type || 'image/jpeg',
        file_size: body.file_size || 0,
        width: body.width || 0,
        height: body.height || 0,
        event_date: body.event_date || null,
        tags: body.tags || [],
        is_public: body.is_public || false,
      })
      .execute()

    if (error) return NextResponse.json({ error }, { status: 500, headers: getCorsHeaders(request, "GET, POST, OPTIONS") })
    return NextResponse.json({ data }, { status: 201, headers: getCorsHeaders(request, "GET, POST, OPTIONS") })
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Internal server error"
    return NextResponse.json({ error: message }, { status: 500, headers: getCorsHeaders(request, "GET, POST, OPTIONS") })
  }
}
