import { NextRequest, NextResponse } from 'next/server'
import { traMenh, soSanhMenh } from '@/lib/calendar/auspicious/nguHanh'

export const runtime = 'edge'

export async function GET(request: NextRequest) {
  const nam1 = parseInt(request.nextUrl.searchParams.get('nam1') || '')
  const nam2 = parseInt(request.nextUrl.searchParams.get('nam2') || '')

  if (!nam1 || !nam2) {
    return NextResponse.json({ error: 'nam1 and nam2 required' }, { status: 400 })
  }

  const menh1 = traMenh(nam1)
  const menh2 = traMenh(nam2)
  const soSanh = soSanhMenh(nam1, nam2)

  return NextResponse.json({
    nam1: { nam: nam1, ...menh1 },
    nam2: { nam: nam2, ...menh2 },
    ...soSanh,
  })
}

export async function OPTIONS() {
  return new Response(null, { status: 204 })
}
