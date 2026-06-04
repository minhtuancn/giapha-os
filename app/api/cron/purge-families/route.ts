import { getDb } from "@/lib/db";
import { NextRequest, NextResponse } from 'next/server'
import {} from '@/lib/db'

function isAuthorized(req: NextRequest): boolean {
  const cronSecret = process.env.CRON_SECRET
  if (!cronSecret) return false // always require secret
  const auth = req.headers.get('authorization')
  return auth === `Bearer ${cronSecret}`
}

/**
 * GET /api/cron/purge-families
 * Hard-deletes families in 'deleted' status whose deleted_at is older than 30 days.
 * Triggered by Vercel Cron (daily). Requires CRON_SECRET bearer token.
 */
export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const db = getDb()
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()

  // Find eligible families first (for logging)
  const { data: toDelete, error: fetchError } = await db
    .from('families')
    .select('id, name, slug, deleted_at')
    .eq('status', 'deleted')
    .lt('deleted_at', thirtyDaysAgo)
    .execute();

  if (fetchError) {
    console.error('[purge-families] fetch error:', fetchError)
    return NextResponse.json({ error: fetchError }, { status: 500 })
  }

  if (!toDelete || toDelete.length === 0) {
    return NextResponse.json({
      purged: 0,
      timestamp: new Date().toISOString(),
    })
  }

  const ids = toDelete.map((f: any) => f.id)
  const { error: deleteError } = await db
    .from('families')
    .delete()
    .in('id', ids)
    .execute();

  if (deleteError) {
    console.error('[purge-families] delete error:', deleteError)
    return NextResponse.json({ error: deleteError }, { status: 500 })
  }

  const purged = toDelete.map((f: any) => ({ id: f.id, slug: f.slug, deleted_at: f.deleted_at }))
  console.log(`[purge-families] Purged ${purged.length} families:`, purged.map(f => f.slug))

  return NextResponse.json({
    purged: purged.length,
    families: purged,
    timestamp: new Date().toISOString(),
  })
}
