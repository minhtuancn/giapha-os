import { NextRequest, NextResponse } from 'next/server'
import { getDb} from "@/lib/db"
import { getCorsHeaders } from "@/utils/api/cors"

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "GET, POST, OPTIONS") })
}

export async function GET(request: NextRequest) {
  const familyId = request.nextUrl.searchParams.get('family_id')
  if (!familyId) {
    return NextResponse.json({ error: 'family_id required' }, { status: 400, headers: getCorsHeaders(request, "GET, POST, OPTIONS") })
  }

  const db = getDb()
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
  try {
    const body = await request.json()
    if (!body.family_id || !body.storage_path || !body.filename) {
      return NextResponse.json({ error: 'family_id, storage_path, filename required' }, { status: 400, headers: getCorsHeaders(request, "GET, POST, OPTIONS") })
    }

    const db = getDb()
    const { data, error } = await db
      .from('gallery_items')
      .insert({
        family_id: body.family_id,
        uploaded_by: body.uploaded_by,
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
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500, headers: getCorsHeaders(request, "GET, POST, OPTIONS") })
  }
}
