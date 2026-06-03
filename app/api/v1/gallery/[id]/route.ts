import { NextRequest, NextResponse } from 'next/server'
import { getDb , getDb} from "@/lib/db"

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  const db = getDb()
  const { error } = await db
    .from('gallery_items')
    .delete()
    .eq('id', id)
    .execute()

  if (error) return NextResponse.json({ error }, { status: 500 })
  return NextResponse.json({ success: true })
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  const body = await request.json()
  const db = getDb()
  const { data, error } = await db
    .from('gallery_items')
    .update(body)
    .eq('id', id)
    .execute()

  if (error) return NextResponse.json({ error }, { status: 500 })
  return NextResponse.json({ data })
}

export async function OPTIONS() {
  return new Response(null, { status: 204 })
}
