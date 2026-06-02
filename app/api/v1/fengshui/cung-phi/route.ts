import { NextRequest, NextResponse } from 'next/server'
import { tinhCungPhi, getCungPhiInfo } from '@/lib/fengshui/batTrach'

export const runtime = 'edge'

export async function GET(request: NextRequest) {
  const namSinh = parseInt(request.nextUrl.searchParams.get('namSinh') || '')
  const gioiTinh = request.nextUrl.searchParams.get('gioiTinh') as 'nam' | 'nữ' | null

  if (!namSinh || !gioiTinh || !['nam', 'nữ'].includes(gioiTinh)) {
    return NextResponse.json({ error: 'namSinh and gioiTinh required' }, { status: 400 })
  }

  const cp = tinhCungPhi(namSinh, gioiTinh)
  const info = getCungPhiInfo(cp)
  return NextResponse.json({ namSinh, gioiTinh, cungPhi: info })
}

export async function OPTIONS() {
  return new Response(null, { status: 204 })
}
