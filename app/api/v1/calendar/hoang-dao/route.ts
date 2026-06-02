import { NextRequest, NextResponse } from 'next/server'
import { tinhGioHoangDao } from '@/lib/calendar/auspicious/gioHoangDao'

export const runtime = 'edge'

export async function GET(request: NextRequest) {
  const dateStr = request.nextUrl.searchParams.get('date') || new Date().toISOString().split('T')[0]
  const parts = dateStr.split('-')
  if (parts.length !== 3) {
    return NextResponse.json({ error: 'Invalid date format. Use YYYY-MM-DD' }, { status: 400 })
  }
  const [y, m, d] = parts.map(Number)
  if (!y || !m || !d) {
    return NextResponse.json({ error: 'Invalid date' }, { status: 400 })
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
  })
}

export async function OPTIONS() {
  return new Response(null, { status: 204 })
}
