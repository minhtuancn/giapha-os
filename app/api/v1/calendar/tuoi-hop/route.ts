import { NextRequest, NextResponse } from 'next/server'
import { tinhQuanHe, getChiName } from '@/lib/calendar/auspicious/tuoiHop'

export const runtime = 'edge'

export async function GET(request: NextRequest) {
  const chi1 = parseInt(request.nextUrl.searchParams.get('chi1') || '')
  const chi2 = parseInt(request.nextUrl.searchParams.get('chi2') || '')

  if (!chi1 || !chi2 || chi1 < 1 || chi1 > 12 || chi2 < 1 || chi2 > 12) {
    return NextResponse.json({ error: 'chi1 and chi2 must be 1-12' }, { status: 400 })
  }

  const result = tinhQuanHe(chi1, chi2)
  return NextResponse.json({
    chi1: { id: chi1, ten: getChiName(chi1) },
    chi2: { id: chi2, ten: getChiName(chi2) },
    quanHe: result,
  })
}

export async function OPTIONS() {
  return new Response(null, { status: 204 })
}
