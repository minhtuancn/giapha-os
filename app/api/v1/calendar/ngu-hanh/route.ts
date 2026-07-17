import { NextRequest, NextResponse } from 'next/server'
import { traMenh, soSanhMenh } from '@/lib/calendar/auspicious/nguHanh'
import { getCorsHeaders } from "@/utils/api/cors"
import { rateLimitMiddleware, getClientIp } from "@/utils/api/rateLimit"

export const runtime = 'edge'

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "GET, OPTIONS") })
}

export async function GET(request: NextRequest) {
  const ip = getClientIp(request);
  const rateLimit = rateLimitMiddleware(`calendar:${ip}`);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many requests", code: "RATE_LIMITED" },
      { status: 429, headers: { "Retry-After": "60", ...getCorsHeaders(request, "GET, OPTIONS") } },
    );
  }

  const nam1 = parseInt(request.nextUrl.searchParams.get('nam1') || '')
  const nam2 = parseInt(request.nextUrl.searchParams.get('nam2') || '')

  if (!nam1 || !nam2) {
    return NextResponse.json({ error: 'nam1 and nam2 required' }, { status: 400, headers: getCorsHeaders(request, "GET, OPTIONS") })
  }

  const menh1 = traMenh(nam1)
  const menh2 = traMenh(nam2)
  const soSanh = soSanhMenh(nam1, nam2)

  return NextResponse.json({
    nam1: { nam: nam1, ...menh1 },
    nam2: { nam: nam2, ...menh2 },
    ...soSanh,
  }, { headers: getCorsHeaders(request, "GET, OPTIONS") })
}
