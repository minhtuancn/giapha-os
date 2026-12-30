import { NextRequest, NextResponse } from 'next/server'
import { hasFamilyAccess, verifyAuth } from "@/utils/api/auth"
import { tenantScope } from "@/utils/api/permissions";
import { getDb } from "@/lib/db"
import { getCorsHeaders } from "@/utils/api/cors"

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "GET, OPTIONS") })
}

export async function GET(request: NextRequest) {
  const headerFamilyId = request.headers ? request.headers.get("x-family-id") || undefined : undefined;
  const auth = await verifyAuth(request)
  if (!auth.valid) {
    return NextResponse.json(
      { error: auth.error ?? "Unauthorized", code: "UNAUTHORIZED" },
      { status: 401, headers: getCorsHeaders(request, "GET, OPTIONS") }
    )
  }

  const familyId = headerFamilyId || request.nextUrl.searchParams.get('family_id');
  if (!familyId) {
    return NextResponse.json(
      { error: 'family_id required', code: "MISSING_FAMILY_ID" },
      { status: 400, headers: getCorsHeaders(request, "GET, OPTIONS") }
    )
  }

  // Verify user belongs to this family
  if (!hasFamilyAccess(auth, familyId)) {
    return NextResponse.json(
      { error: "Access denied to this family", code: "FORBIDDEN" },
      { status: 403, headers: getCorsHeaders(request, "GET, OPTIONS") }
    )
  }

  const db = getDb(tenantScope(auth))
  const { data, error } = await db
    .from('gallery_items')
    .select('*')
    .eq('family_id', familyId)
    .order('created_at', { ascending: false })
    .execute()

  if (error) return NextResponse.json({ error }, { status: 500, headers: getCorsHeaders(request, "GET, OPTIONS") })
  return NextResponse.json({ data }, { headers: getCorsHeaders(request, "GET, OPTIONS") })
}
