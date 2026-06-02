import { NextRequest, NextResponse } from 'next/server'
import { tinhBatTrach } from '@/lib/fengshui/batTrach'

export const runtime = 'edge'

export async function GET(request: NextRequest) {
  const namSinh = parseInt(request.nextUrl.searchParams.get('namSinh') || '')
  const gioiTinh = request.nextUrl.searchParams.get('gioiTinh') as 'nam' | 'nữ' | null

  if (!namSinh || !gioiTinh || !['nam', 'nữ'].includes(gioiTinh)) {
    return NextResponse.json({ error: 'namSinh and gioiTinh (nam/nữ) required' }, { status: 400 })
  }

  const result = tinhBatTrach(namSinh, gioiTinh)
  return NextResponse.json(result)
}

export async function OPTIONS() {
  return new Response(null, { status: 204 })
}
