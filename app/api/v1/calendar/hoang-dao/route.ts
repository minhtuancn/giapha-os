import { NextRequest, NextResponse } from 'next/server'
import { tinhGioHoangDao } from '@/lib/calendar/auspicious/gioHoangDao'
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
  const parts = dateStr.split('-')
  if (parts.length !== 3) {
    return NextResponse.json({ error: 'Invalid date format. Use YYYY-MM-DD' }, { status: 400, headers: getCorsHeaders(request, "GET, OPTIONS") })
  }
  const [y, m, d] = parts.map(Number)
  if (!y || !m || !d) {
    return NextResponse.json({ error: 'Invalid date' }, { status: 400, headers: getCorsHeaders(request, "GET, OPTIONS") })
  }

  const gio = tinhGioHoangDao(d, m, y)
  const hoangDao = gio.filter(g => g.loai === 'Hoàng Đạo')
  const hacDao = gio.filter(g => g.loai === 'Hắc Đạo')

  return NextResponse.json({
    date: dateStr,
    totalGio: gio.length,
    hoangDao,
    hacDao,
    hoangDaoCount: hoangDao.length,
    hacDaoCount: hacDao.length,
  }, { headers: getCorsHeaders(request, "GET, OPTIONS") })
}
