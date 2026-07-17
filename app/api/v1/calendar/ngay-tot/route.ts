import { NextRequest, NextResponse } from 'next/server'
import { danhGiaNgay, tinhTruc } from '@/lib/calendar/auspicious/ngayTot'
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

  const dateStr = request.nextUrl.searchParams.get('date') || new Date().toISOString().split('T')[0]
  const event = request.nextUrl.searchParams.get('event')

  const parts = dateStr.split('-')
  if (parts.length !== 3) {
    return NextResponse.json({ error: 'Invalid date format' }, { status: 400, headers: getCorsHeaders(request, "GET, OPTIONS") })
  }
  const [y, m, d] = parts.map(Number)

  const truc = tinhTruc(d, m, y)
  const danhGia = danhGiaNgay(d, m, y)

  if (event && danhGia[event]) {
    return NextResponse.json({
      date: dateStr, truc, event,
      danhGia: danhGia[event],
    }, { headers: getCorsHeaders(request, "GET, OPTIONS") })
  }

  return NextResponse.json({ date: dateStr, truc, danhGia }, { headers: getCorsHeaders(request, "GET, OPTIONS") })
}
