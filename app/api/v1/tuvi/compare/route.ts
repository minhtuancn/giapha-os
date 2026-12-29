import { NextRequest } from "next/server"
import { verifyAuth } from "@/utils/api/auth"
import { tenantScope } from "@/utils/api/permissions";
import { getDb } from "@/lib/db"
import { getCorsHeaders } from "@/utils/api/cors"
import { gioiTinhOf, hopTuoi, lunarBirthYear } from '@/lib/tuvi/tuoi'

function jsonResponse(request: Request, data: unknown, status = 200) {
  return Response.json(data, { status, headers: getCorsHeaders(request, "POST, OPTIONS") })
}

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "POST, OPTIONS") })
}

async function getAge(db: ReturnType<typeof getDb>, id: string) {
  const { data: m } = await db
    .from('persons')
    .select('gender, birth_year, birth_month, birth_day, lunar_birth_year')
    .eq('id', id)
    .maybeSingle()
  const nam = m && lunarBirthYear({ gender: m.gender, birthYear: m.birth_year, birthMonth: m.birth_month, birthDay: m.birth_day, lunarYear: m.lunar_birth_year })
  return nam ? { nam, gioiTinh: gioiTinhOf(m.gender) } : null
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
    const { memberId1, memberId2 } = await request.json()

    if (!memberId1 || !memberId2) {
      return errorResponse(request, "Both memberId1 and memberId2 required", "VALIDATION_ERROR", 400)
    }

    const db = getDb(tenantScope(auth))
    const [first, second] = await Promise.all([getAge(db, memberId1), getAge(db, memberId2)])
    if (!first || !second) return errorResponse(request, "Member not found or without a year of birth", "NOT_FOUND", 404)
    return jsonResponse(request, { success: true, ...hopTuoi(first, second) })
  } catch (error) {
    console.error('TuVi compare error:', error)
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500)
  }
}
