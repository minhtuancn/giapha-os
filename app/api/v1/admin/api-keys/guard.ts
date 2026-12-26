import { NextRequest, NextResponse } from 'next/server'
import { verifyAuth } from "@/utils/api/auth"
import { getCorsHeaders } from "@/utils/api/cors"
import { isPlatformAdmin } from "@/utils/api/permissions"

/** The error response for callers who are not platform administrators, else null. */
export async function requirePlatformAdmin(request: NextRequest): Promise<NextResponse | null> {
  const auth = await verifyAuth(request)
  const headers = getCorsHeaders(request, "GET, POST, PATCH, DELETE, OPTIONS")
  if (!auth.valid) {
    return NextResponse.json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, { status: 401, headers })
  }
  if (!isPlatformAdmin(auth)) {
    return NextResponse.json({ error: 'Forbidden', code: 'FORBIDDEN' }, { status: 403, headers })
  }
  return null
}
