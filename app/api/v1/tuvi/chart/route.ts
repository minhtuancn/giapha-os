import { NextRequest } from "next/server"
import { verifyAuth } from "@/utils/api/auth"
import { tenantScope } from "@/utils/api/permissions";
import { getDb } from "@/lib/db"
import { getCorsHeaders } from "@/utils/api/cors"
import { lapLaSo } from '@/lib/tuvi'
import { gioiTinhOf } from '@/lib/tuvi/tuoi'

function jsonResponse(request: Request, data: unknown, status = 200) {
  return Response.json(data, { status, headers: getCorsHeaders(request, "POST, OPTIONS") })
}

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "POST, OPTIONS") })
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "POST, OPTIONS") })
}

export async function POST(request: NextRequest) {
  const auth = await verifyAuth(request)
  if (!auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401)
  }

  try {
    const body = await request.json()
    const { memberId } = body
    // The hour of the clock; without one the chart is that of midnight.
    const gio = Number.isInteger(body.hour) && body.hour >= 0 && body.hour <= 23 ? body.hour : 0

    if (!memberId) {
      return errorResponse(request, "memberId is required", "VALIDATION_ERROR", 400)
    }

    const db = getDb(tenantScope(auth))

    const { data: members, error: memberError } = await db
      .from('persons')
      .select('id, full_name, birth_year, birth_month, birth_day, gender')
      .eq('id', memberId)
      .execute()

    if (memberError || !members || members.length === 0) {
      return errorResponse(request, "Member not found", "NOT_FOUND", 404)
    }

    const m = members[0]
    if (!m.birth_day || !m.birth_month || !m.birth_year) {
      return errorResponse(request, "Member has no birth data", "VALIDATION_ERROR", 400)
    }

    const chart = lapLaSo({
      hoTen: m.full_name || '',
      ngay: Number(m.birth_day),
      thang: Number(m.birth_month),
      nam: Number(m.birth_year),
      gio,
      gioiTinh: gioiTinhOf(m.gender),
    })
    return jsonResponse(request, { success: true, chart })
  } catch (error) {
    console.error('TuVi chart error:', error)
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500)
  }
}
