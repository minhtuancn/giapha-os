import { NextRequest, NextResponse } from 'next/server'
import { tinhCungPhi, getCungPhiInfo } from '@/lib/fengshui/batTrach'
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

  const namSinh = parseInt(request.nextUrl.searchParams.get('namSinh') || '')
  const gioiTinh = request.nextUrl.searchParams.get('gioiTinh') as 'nam' | 'nữ' | null

  if (!namSinh || !gioiTinh || !['nam', 'nữ'].includes(gioiTinh)) {
    return NextResponse.json({ error: 'namSinh and gioiTinh required' }, { status: 400, headers: getCorsHeaders(request, "GET, OPTIONS") })
  }

  const cp = tinhCungPhi(namSinh, gioiTinh)
  const info = getCungPhiInfo(cp)
  return NextResponse.json({ namSinh, gioiTinh, cungPhi: info }, { headers: getCorsHeaders(request, "GET, OPTIONS") })
}
