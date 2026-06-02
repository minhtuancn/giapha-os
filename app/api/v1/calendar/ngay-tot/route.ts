import { NextRequest, NextResponse } from 'next/server'
import { danhGiaNgay, tinhTruc } from '@/lib/calendar/auspicious/ngayTot'

export const runtime = 'edge'

export async function GET(request: NextRequest) {
  const dateStr = request.nextUrl.searchParams.get('date') || new Date().toISOString().split('T')[0]
  const event = request.nextUrl.searchParams.get('event')

  const parts = dateStr.split('-')
  if (parts.length !== 3) {
    return NextResponse.json({ error: 'Invalid date format' }, { status: 400 })
  }
  const [y, m, d] = parts.map(Number)

  const truc = tinhTruc(d, m, y)
  const danhGia = danhGiaNgay(d, m, y)

  if (event && danhGia[event]) {
    return NextResponse.json({
      date: dateStr, truc, event,
      danhGia: danhGia[event],
    })
  }

  return NextResponse.json({ date: dateStr, truc, danhGia })
}

export async function OPTIONS() {
  return new Response(null, { status: 204 })
}
