import { NextRequest, NextResponse } from 'next/server'
import { timSon24 } from '@/lib/fengshui/laBan'

export const runtime = 'edge'

export async function GET(request: NextRequest) {
  const degree = parseFloat(request.nextUrl.searchParams.get('degree') || '')
  if (isNaN(degree)) {
    return NextResponse.json({ error: 'degree (0-360) required' }, { status: 400 })
  }
  const result = timSon24(degree)
  return NextResponse.json(result)
}

export async function OPTIONS() {
  return new Response(null, { status: 204 })
}
