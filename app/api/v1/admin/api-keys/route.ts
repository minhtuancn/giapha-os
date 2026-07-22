import { NextRequest, NextResponse } from 'next/server'
import { getDb} from "@/lib/db"
import { generateApiKey } from '@/utils/api/keyManager'
import { getCorsHeaders } from "@/utils/api/cors"

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "GET, POST, OPTIONS") })
}

export async function GET(request: NextRequest) {
  const headerFamilyId = request.headers ? request.headers.get("x-family-id") || undefined : undefined;
  const familyId = headerFamilyId || request.nextUrl.searchParams.get('family_id');
  const db = getDb(familyId || undefined);

  let query = db.from('api_keys').select('id, family_id, name, key_prefix, permissions, quota_limit, quota_used, quota_period, is_active, expires_at, last_used_at, created_at')

  if (familyId) query = query.eq('family_id', familyId)
  query = query.order('created_at', { ascending: false })

  const { data, error } = await query.execute()
  if (error) return NextResponse.json({ error }, { status: 500, headers: getCorsHeaders(request, "GET, POST, OPTIONS") })
  return NextResponse.json({ data }, { headers: getCorsHeaders(request, "GET, POST, OPTIONS") })
}

export async function POST(request: NextRequest) {
  const familyId = request.headers ? request.headers.get("x-family-id") || undefined : undefined;
  try {
    const body = await request.json()
    const { family_id, name, permissions, quota_limit, quota_period, expires_at } = body

    if (!family_id) {
      return NextResponse.json({ error: 'family_id required' }, { status: 400, headers: getCorsHeaders(request, "GET, POST, OPTIONS") })
    }

    const { plainKey, prefix, hash } = generateApiKey()
    const db = getDb(familyId)

    const { data, error } = await db
      .from('api_keys')
      .insert({
        family_id,
        name: name || '',
        key_prefix: prefix,
        key_hash: hash,
        permissions: permissions || ['read'],
        quota_limit: quota_limit || 1000,
        quota_period: quota_period || 'day',
        expires_at: expires_at || null,
      })
      .execute()

    if (error) return NextResponse.json({ error }, { status: 500, headers: getCorsHeaders(request, "GET, POST, OPTIONS") })
    return NextResponse.json({ data, plainKey }, { status: 201, headers: getCorsHeaders(request, "GET, POST, OPTIONS") })
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500, headers: getCorsHeaders(request, "GET, POST, OPTIONS") })
  }
}
