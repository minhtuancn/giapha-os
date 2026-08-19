import { NextRequest, NextResponse } from 'next/server'
import { verifyAuth } from "@/utils/api/auth"
import { getDb } from "@/lib/db"
import { getStorage } from "@/lib/storage"
import { getCorsHeaders } from "@/utils/api/cors"
import { rateLimitMiddleware, getClientIp } from "@/utils/api/rateLimit"

export const runtime = 'nodejs'

const ALLOWED_TYPES = new Set([
  'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif',
])
const MAX_SIZE = 20 * 1024 * 1024 // 20 MB

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "POST, OPTIONS") })
}

export async function POST(request: NextRequest) {
  const _familyId = request.headers ? request.headers.get("x-family-id") || undefined : undefined;
  // Rate limit: 20 uploads per minute per IP
  const ip = getClientIp(request)
  const rl = rateLimitMiddleware(`gallery-upload:${ip}`, { maxTokens: 20, refillRate: 0.33, windowMs: 60_000 })
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many upload requests', code: 'RATE_LIMITED' },
      { status: 429, headers: { 'Retry-After': '60', ...getCorsHeaders(request, 'POST, OPTIONS') } }
    )
  }

  const auth = await verifyAuth(request)
  if (!auth.valid) {
    return NextResponse.json(
      { error: auth.error ?? "Unauthorized", code: "UNAUTHORIZED" },
      { status: 401, headers: getCorsHeaders(request, "POST, OPTIONS") }
    )
  }

  try {
    const formData = await request.formData()
    const file = formData.get('file') as File | null
    const familyId = formData.get('family_id') as string
    const title = (formData.get('title') as string) || ''
    const tagsStr = (formData.get('tags') as string) || ''
    const albumId = (formData.get('album_id') as string) || null

    if (!file || !familyId) {
      return NextResponse.json(
        { error: 'Missing required fields: file, family_id', code: "MISSING_FIELDS" },
        { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") }
      )
    }

    // Verify user belongs to this family
    if (auth.familyId && auth.familyId !== familyId) {
      return NextResponse.json(
        { error: "Access denied to this family", code: "FORBIDDEN" },
        { status: 403, headers: getCorsHeaders(request, "POST, OPTIONS") }
      )
    }

    // Validate file type
    const mimeType = file.type || `image/${file.name.split('.').pop()}`
    if (!ALLOWED_TYPES.has(mimeType)) {
      return NextResponse.json(
        { error: 'File type not allowed. Accepted: jpeg, png, webp, gif, heic', code: "INVALID_TYPE" },
        { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") }
      )
    }

    // Validate file size
    if (file.size > MAX_SIZE) {
      return NextResponse.json(
        { error: 'File too large (max 20 MB)', code: "FILE_TOO_LARGE" },
        { status: 413, headers: getCorsHeaders(request, "POST, OPTIONS") }
      )
    }

    const buffer = Buffer.from(await file.arrayBuffer())
    const ext = file.name.split('.').pop() || 'jpg'
    const uniqueName = `${crypto.randomUUID()}.${ext}`
    const storagePath = `${familyId}/${uniqueName}`

    // Upload via storage provider (MinIO or local)
    const storage = getStorage()
    const { url, error: uploadError } = await storage.upload('gallery', storagePath, buffer)

    if (uploadError || !url) {
      return NextResponse.json(
        { error: 'Upload failed', code: "UPLOAD_ERROR" },
        { status: 500, headers: getCorsHeaders(request, "POST, OPTIONS") }
      )
    }

    const db = getDb(familyId)
    const tags = tagsStr ? tagsStr.split(',').map((t: string) => t.trim()).filter(Boolean) : []
    const { data, error } = await db
      .from('gallery_items')
      .insert({
        family_id: familyId,
        uploaded_by: auth.userId,
        album_id: albumId,
        title,
        filename: file.name,
        storage_path: url,
        mime_type: mimeType,
        file_size: file.size,
        tags,
        width: 0,
        height: 0,
      })
      .execute()

    if (error) return NextResponse.json({ error }, { status: 500, headers: getCorsHeaders(request, "POST, OPTIONS") })
    return NextResponse.json({ success: true, data }, { status: 201, headers: getCorsHeaders(request, "POST, OPTIONS") })
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Internal server error"
    return NextResponse.json({ error: message }, { status: 500, headers: getCorsHeaders(request, "POST, OPTIONS") })
  }
}
