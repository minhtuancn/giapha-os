import { NextRequest, NextResponse } from 'next/server'
import { hasFamilyAccess, verifyAuth } from "@/utils/api/auth"
import { tenantScope } from "@/utils/api/permissions";
import { getDb } from "@/lib/db"
import { getStorage } from "@/lib/storage"
import { getCorsHeaders } from "@/utils/api/cors"
import { rateLimitMiddleware, getClientIp } from "@/utils/api/rateLimit"
import sharp from "sharp";

export const runtime = 'nodejs'

const MAX_SIZE = 20 * 1024 * 1024 // 20 MB

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "POST, OPTIONS") })
}

export async function POST(request: NextRequest) {
  // A family photo day is many pictures at once: 60, then one a second
  const ip = getClientIp(request)
  const rl = rateLimitMiddleware(`gallery-upload:${ip}`, { maxTokens: 60, refillRate: 1, windowMs: 60_000 })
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
    if (!hasFamilyAccess(auth, familyId)) {
      return NextResponse.json(
        { error: "Access denied to this family", code: "FORBIDDEN" },
        { status: 403, headers: getCorsHeaders(request, "POST, OPTIONS") }
      )
    }

    // Validate file size
    if (file.size > MAX_SIZE) {
      return NextResponse.json(
        { error: 'File too large (max 20 MB)', code: "FILE_TOO_LARGE" },
        { status: 413, headers: getCorsHeaders(request, "POST, OPTIONS") }
      )
    }

    // Whatever the file says it is, it has to be a picture. Drawing it anew stands
    // it upright and leaves out where it was taken: the bucket is public.
    const picture = await sharp(Buffer.from(await file.arrayBuffer()))
      .rotate()
      .resize(2400, 2400, { fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' })
      .jpeg({ quality: 85 })
      .toBuffer({ resolveWithObject: true })
      .catch(() => null)
    if (!picture) {
      return NextResponse.json(
        { error: 'Not a readable picture. Accepted: jpeg, png, webp, gif', code: "INVALID_TYPE" },
        { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") }
      )
    }
    const storagePath = `${familyId}/${crypto.randomUUID()}.jpg`

    // Upload via storage provider (MinIO or local)
    const storage = getStorage()
    const { url, error: uploadError } = await storage.upload('gallery', storagePath, picture.data)

    if (uploadError || !url) {
      console.error('Gallery upload failed:', uploadError)
      return NextResponse.json(
        { error: 'Upload failed', code: "UPLOAD_ERROR" },
        { status: 500, headers: getCorsHeaders(request, "POST, OPTIONS") }
      )
    }

    const db = getDb(tenantScope(auth))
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
        mime_type: 'image/jpeg',
        file_size: picture.info.size,
        tags,
        width: picture.info.width,
        height: picture.info.height,
      })
      .execute()

    if (error) {
      console.error('Gallery item not saved:', error)
      await storage.delete('gallery', [storagePath])
      return NextResponse.json({ error: 'Upload failed', code: 'DB_ERROR' }, { status: 500, headers: getCorsHeaders(request, "POST, OPTIONS") })
    }
    return NextResponse.json({ success: true, data }, { status: 201, headers: getCorsHeaders(request, "POST, OPTIONS") })
  } catch (e: unknown) {
    console.error('Gallery upload failed:', e)
    return NextResponse.json({ error: 'Internal server error', code: 'INTERNAL_ERROR' }, { status: 500, headers: getCorsHeaders(request, "POST, OPTIONS") })
  }
}
