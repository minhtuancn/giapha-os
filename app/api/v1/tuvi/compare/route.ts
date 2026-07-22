import { NextRequest } from "next/server"
import { verifyAuth } from "@/utils/api/auth"
import { getDb } from "@/lib/db"
import { getCorsHeaders } from "@/utils/api/cors"
import { lapLaSo } from '@/lib/tuvi'
import type { LaSoData, GioiTinh } from '@/lib/tuvi'

function jsonResponse(request: Request, data: unknown, status = 200) {
  return Response.json(data, { status, headers: getCorsHeaders(request, "POST, OPTIONS") })
}

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "POST, OPTIONS") })
}

async function getMemberChart(db: ReturnType<typeof getDb>, id: string): Promise<LaSoData | null> {
  const { data: members } = await db
    .from('persons')
    .select('id, full_name, birth_year, birth_month, birth_day, gender')
    .eq('id', id)
    .execute()
  if (!members || members.length === 0) return null
  const m = members[0]
  if (!m.birth_day || !m.birth_month || !m.birth_year) return null
  const gioiTinh: GioiTinh = m.gender === 'male' ? 1 : -1
  return lapLaSo({
    hoTen: m.full_name || '',
    ngay: Number(m.birth_day),
    thang: Number(m.birth_month),
    nam: Number(m.birth_year),
    gio: 0,
    gioiTinh,
    duongLich: true,
  })
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "POST, OPTIONS") })
}

export async function POST(request: NextRequest) {
  const familyId = request.headers ? request.headers.get("x-family-id") || undefined : undefined;
  const auth = await verifyAuth(request)
  if (!auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401)
  }

  try {
    const { memberId1, memberId2 } = await request.json()

    if (!memberId1 || !memberId2) {
      return errorResponse(request, "Both memberId1 and memberId2 required", "VALIDATION_ERROR", 400)
    }

    const db = getDb(familyId)
    const [chart1, chart2] = await Promise.all([
      getMemberChart(db, memberId1),
      getMemberChart(db, memberId2),
    ])

    if (!chart1) return errorResponse(request, `Member ${memberId1} not found or has no birth data`, "NOT_FOUND", 404)
    if (!chart2) return errorResponse(request, `Member ${memberId2} not found or has no birth data`, "NOT_FOUND", 404)

    const info1 = chart1.info, info2 = chart2.info
    const menhMatch = info1.menhCuc === info2.menhCuc ? 'Cùng Mệnh Cục' : 'Khác Mệnh Cục'
    const canChiMatch = (info1.canNam === info2.canNam && info1.chiNam === info2.chiNam)
      ? 'Cùng năm sinh' : 'Khác năm sinh'

    return jsonResponse(request, {
      success: true,
      chart1,
      chart2,
      compatibility: {
        menh: menhMatch,
        canChi: canChiMatch,
        phuThe: 'Cần AI phân tích thêm',
        overall: 'Tổng hợp',
      },
    })
  } catch (error) {
    console.error('TuVi compare error:', error)
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500)
  }
}
