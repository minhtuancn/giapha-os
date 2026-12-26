import { NextRequest } from "next/server"
import { verifyAuth } from "@/utils/api/auth"
import { tenantScope } from "@/utils/api/permissions";
import { getDb } from "@/lib/db"
import { getCorsHeaders } from "@/utils/api/cors"
import { lapLaSo, cached, setCache } from '@/lib/tuvi'
import type { LaSoData, GioiTinh } from '@/lib/tuvi'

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
    const { memberId, forceRefresh } = body

    if (!memberId) {
      return errorResponse(request, "memberId is required", "VALIDATION_ERROR", 400)
    }

    const db = getDb(tenantScope(auth))

    const { data: members, error: memberError } = await db
      .from('persons')
      .select('id, full_name, birth_year, birth_month, birth_day, gender, lunar_birth_day, lunar_birth_month, lunar_birth_year, branch_id')
      .eq('id', memberId)
      .execute()

    if (memberError || !members || members.length === 0) {
      return errorResponse(request, "Member not found", "NOT_FOUND", 404)
    }

    const m = members[0]
    if (!m.birth_day || !m.birth_month || !m.birth_year) {
      return errorResponse(request, "Member has no birth data", "VALIDATION_ERROR", 400)
    }

    // Editing the birth date or gender must produce a new chart.
    const chartHash = `${m.birth_day}-${m.birth_month}-${m.birth_year}-${m.gender}`
    const chartKey = `tuvi:${memberId}:${chartHash}`

    // Check in-memory cache first (fastest)
    if (!forceRefresh) {
      const memCached = cached<LaSoData>(chartKey)
      if (memCached) {
        return jsonResponse(request, { success: true, chart: memCached, cached: true, source: 'memory' })
      }
    }

    // Check DB cache (slower)
    if (!forceRefresh) {
      const { data: dbCached } = await db
        .from('tuvi_charts')
        .select('chart_data')
        .eq('member_id', memberId)
        .eq('chart_hash', chartHash)
        .maybeSingle()
      if (dbCached && dbCached.chart_data) {
        setCache(chartKey, dbCached.chart_data as LaSoData, 3600000) // 1h memory cache
        return jsonResponse(request, { success: true, chart: dbCached.chart_data, cached: true, source: 'db' })
      }
    }

    const gioiTinh: GioiTinh = m.gender === 'male' ? 1 : -1

    const chart: LaSoData = lapLaSo({
      hoTen: m.full_name || '',
      ngay: Number(m.birth_day),
      thang: Number(m.birth_month),
      nam: Number(m.birth_year),
      gio: 0,
      gioiTinh,
      duongLich: true,
    })

    setCache(chartKey, chart, 3600000) // cache in memory for 1h

    await db
      .from('tuvi_charts')
      .upsert({
        member_id: memberId,
        chart_data: chart,
        chart_hash: chartHash,
      }, { onConflict: 'member_id' })
      .execute()

    return jsonResponse(request, { success: true, chart, cached: false })
  } catch (error) {
    console.error('TuVi chart error:', error)
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500)
  }
}
