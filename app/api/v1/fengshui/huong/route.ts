import { NextRequest, NextResponse } from 'next/server'
import { timSon24 } from '@/lib/fengshui/laBan'
import { getCorsHeaders } from "@/utils/api/cors"
import { rateLimitMiddleware, getClientIp } from "@/utils/api/rateLimit"

export const runtime = 'edge'

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "GET, OPTIONS") })
}

export async function GET(request: NextRequest) {
  const ip = getClientIp(request);
  const rateLimit = rateLimitMiddleware(`fengshui:${ip}`);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many requests", code: "RATE_LIMITED" },
      { status: 429, headers: { "Retry-After": "60", ...getCorsHeaders(request, "GET, OPTIONS") } },
    );
  }

  const degree = parseFloat(request.nextUrl.searchParams.get('degree') || '')
  if (isNaN(degree)) {
    return NextResponse.json({ error: 'degree (0-360) required' }, { status: 400, headers: getCorsHeaders(request, "GET, OPTIONS") })
  }
  const result = timSon24(degree)
  return NextResponse.json(result, { headers: getCorsHeaders(request, "GET, OPTIONS") })
}
