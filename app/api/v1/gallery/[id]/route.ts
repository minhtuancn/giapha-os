import { NextRequest, NextResponse } from 'next/server'
import { getDb} from "@/lib/db"
import { getCorsHeaders } from "@/utils/api/cors"

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "DELETE, PATCH, OPTIONS") })
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  const db = getDb()
  const { error } = await db
    .from('gallery_items')
    .delete()
    .eq('id', id)
    .execute()

  if (error) return NextResponse.json({ error }, { status: 500, headers: getCorsHeaders(request, "DELETE, PATCH, OPTIONS") })
  return NextResponse.json({ success: true }, { headers: getCorsHeaders(request, "DELETE, PATCH, OPTIONS") })
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  const body = await request.json()
  const db = getDb()
  const { data, error } = await db
    .from('gallery_items')
    .update(body)
    .eq('id', id)
    .execute()

  if (error) return NextResponse.json({ error }, { status: 500, headers: getCorsHeaders(request, "DELETE, PATCH, OPTIONS") })
  return NextResponse.json({ data }, { headers: getCorsHeaders(request, "DELETE, PATCH, OPTIONS") })
}
