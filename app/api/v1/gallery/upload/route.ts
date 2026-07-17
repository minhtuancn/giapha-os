import { NextRequest, NextResponse } from 'next/server'
import { getDb} from "@/lib/db"
import { getCorsHeaders } from "@/utils/api/cors"
import { writeFile, mkdir } from 'fs/promises'
import { join } from 'path'

export const runtime = 'nodejs'

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "POST, OPTIONS") })
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get('file') as File
    const familyId = formData.get('family_id') as string
    const uploadedBy = formData.get('uploaded_by') as string
    const title = (formData.get('title') as string) || ''
    const tagsStr = (formData.get('tags') as string) || ''

    if (!file || !familyId || !uploadedBy) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400, headers: getCorsHeaders(request, "POST, OPTIONS") })
    }

    const buffer = Buffer.from(await file.arrayBuffer())
    const ext = file.name.split('.').pop() || 'jpg'
    const uniqueName = `${crypto.randomUUID()}.${ext}`
    const relPath = `${familyId}/${uniqueName}`

    const uploadDir = join(process.cwd(), 'public', 'uploads', 'gallery', familyId)
    await mkdir(uploadDir, { recursive: true })
    await writeFile(join(uploadDir, uniqueName), buffer)

    const publicUrl = `/uploads/gallery/${relPath}`

    const db = getDb()
    const tags = tagsStr ? tagsStr.split(',').map((t: string) => t.trim()).filter(Boolean) : []
    const { data, error } = await db
      .from('gallery_items')
      .insert({
        family_id: familyId,
        uploaded_by: uploadedBy,
        title,
        filename: file.name,
        storage_path: publicUrl,
        mime_type: file.type || `image/${ext}`,
        file_size: file.size,
        tags,
        width: 0,
        height: 0,
      })
      .execute()

    if (error) return NextResponse.json({ error }, { status: 500, headers: getCorsHeaders(request, "POST, OPTIONS") })
    return NextResponse.json({ success: true, data }, { headers: getCorsHeaders(request, "POST, OPTIONS") })
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500, headers: getCorsHeaders(request, "POST, OPTIONS") })
  }
}
