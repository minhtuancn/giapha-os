import { NextRequest, NextResponse } from 'next/server'
import { getDb } from "@/lib/db"
import { getCorsHeaders } from "@/utils/api/cors"
import { requirePlatformAdmin } from '../guard'

const METHODS = "PATCH, OPTIONS"

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, METHODS) })
}

/** PATCH /api/v1/admin/api-keys/[id] — enable or disable a key. */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requirePlatformAdmin(request)
  if (denied) return denied

  const headers = getCorsHeaders(request, METHODS)
  const body = await request.json().catch(() => null)
  if (typeof body?.is_active !== 'boolean') {
    return NextResponse.json({ error: 'is_active must be a boolean', code: 'VALIDATION_ERROR' }, { status: 400, headers })
  }

  const { data, error } = await getDb()
    .from('api_keys')
    .update({ is_active: body.is_active, updated_at: new Date().toISOString() })
    .eq('id', (await params).id)
    .select('id, is_active')
    .maybeSingle()
  if (error || !data) {
    return NextResponse.json({ error: 'API key not found', code: 'NOT_FOUND' }, { status: 404, headers })
  }
  return NextResponse.json({ data }, { headers })
}
