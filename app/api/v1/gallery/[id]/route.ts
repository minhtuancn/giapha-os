import { NextRequest, NextResponse } from 'next/server'
import { verifyAuth } from "@/utils/api/auth"
import { getDb } from "@/lib/db"
import { getCorsHeaders } from "@/utils/api/cors"

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "DELETE, PATCH, OPTIONS") })
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const familyId = request.headers ? request.headers.get("x-family-id") || undefined : undefined;
  const auth = await verifyAuth(request)
  if (!auth.valid) {
    return NextResponse.json(
      { error: auth.error ?? "Unauthorized", code: "UNAUTHORIZED" },
      { status: 401, headers: getCorsHeaders(request, "DELETE, PATCH, OPTIONS") }
    )
  }

  const { id } = await params
  const db = getDb(familyId)

  // Verify item exists and belongs to user's family
  const { data: item } = await db
    .from('gallery_items')
    .select('id, family_id')
    .eq('id', id)
    .single()

  if (!item) {
    return NextResponse.json(
      { error: "Gallery item not found", code: "NOT_FOUND" },
      { status: 404, headers: getCorsHeaders(request, "DELETE, PATCH, OPTIONS") }
    )
  }

  if (auth.familyId && auth.familyId !== item.family_id) {
    return NextResponse.json(
      { error: "Access denied", code: "FORBIDDEN" },
      { status: 403, headers: getCorsHeaders(request, "DELETE, PATCH, OPTIONS") }
    )
  }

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
  const familyId = request.headers ? request.headers.get("x-family-id") || undefined : undefined;
  const auth = await verifyAuth(request)
  if (!auth.valid) {
    return NextResponse.json(
      { error: auth.error ?? "Unauthorized", code: "UNAUTHORIZED" },
      { status: 401, headers: getCorsHeaders(request, "DELETE, PATCH, OPTIONS") }
    )
  }

  // Only admin/editor can update gallery metadata
  const isAdminLevel = auth.userRole === "owner" || auth.userRole === "admin" || auth.userRole === "editor" || auth.profileRole === "admin" || auth.profileRole === "editor";
  if (!isAdminLevel) {
    return NextResponse.json(
      { error: "Insufficient permissions", code: "FORBIDDEN" },
      { status: 403, headers: getCorsHeaders(request, "DELETE, PATCH, OPTIONS") }
    )
  }

  const { id } = await params
  const body = await request.json()
  const db = getDb(familyId)

  // Verify item belongs to user's family
  const { data: item } = await db
    .from('gallery_items')
    .select('id, family_id')
    .eq('id', id)
    .single()

  if (!item) {
    return NextResponse.json(
      { error: "Gallery item not found", code: "NOT_FOUND" },
      { status: 404, headers: getCorsHeaders(request, "DELETE, PATCH, OPTIONS") }
    )
  }

  if (auth.familyId && auth.familyId !== item.family_id) {
    return NextResponse.json(
      { error: "Access denied", code: "FORBIDDEN" },
      { status: 403, headers: getCorsHeaders(request, "DELETE, PATCH, OPTIONS") }
    )
  }

  // Whitelist allowed fields to prevent mass assignment
  const allowedFields = ['title', 'description', 'tags', 'is_public', 'event_date', 'album_id']
  const updateData: Record<string, unknown> = {}
  for (const field of allowedFields) {
    if (field in body) updateData[field] = body[field]
  }

  if (Object.keys(updateData).length === 0) {
    return NextResponse.json(
      { error: "No valid fields to update", code: "EMPTY_UPDATE" },
      { status: 400, headers: getCorsHeaders(request, "DELETE, PATCH, OPTIONS") }
    )
  }

  const { data, error } = await db
    .from('gallery_items')
    .update(updateData)
    .eq('id', id)
    .execute()

  if (error) return NextResponse.json({ error }, { status: 500, headers: getCorsHeaders(request, "DELETE, PATCH, OPTIONS") })
  return NextResponse.json({ data }, { headers: getCorsHeaders(request, "DELETE, PATCH, OPTIONS") })
}
