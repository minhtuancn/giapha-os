import { randomBytes, createHash, timingSafeEqual } from 'crypto'
import { getDb } from '@/lib/db'

const KEY_LENGTH = 32 // 32 bytes → 64 hex chars
const PREFIX_LENGTH = 8

export function generateApiKey(): { plainKey: string; prefix: string; hash: string } {
  const bytes = randomBytes(KEY_LENGTH)
  const plainKey = bytes.toString('hex')
  const prefix = plainKey.slice(0, PREFIX_LENGTH)
  const hash = createHash('sha256').update(plainKey).digest('hex')
  return { plainKey, prefix, hash }
}

export function hashKey(key: string): string {
  return createHash('sha256').update(key).digest('hex')
}

export async function validateApiKeyV2(request: Request): Promise<{
  valid: boolean
  error?: string
  familyId?: string
  keyId?: string
}> {
  const authHeader = request.headers.get('Authorization')
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { valid: false, error: 'Missing or invalid Authorization header' }
  }

  const key = authHeader.slice(7).trim()
  if (!key) return { valid: false, error: 'Missing API key' }

  try {
    const hash = hashKey(key)
    const db = getDb()
    const { data: keys } = await db
      .from('api_keys')
      .select('id, family_id, quota_limit, quota_used, quota_period, quota_reset_at, is_active, expires_at')
      .eq('key_hash', hash)
      .execute()

    if (!keys || keys.length === 0) {
      return { valid: false, error: 'Invalid API key' }
    }

    const apiKey = keys[0]
    if (!apiKey.is_active) {
      return { valid: false, error: 'API key is disabled' }
    }

    if (apiKey.expires_at && new Date(apiKey.expires_at) < new Date()) {
      return { valid: false, error: 'API key has expired' }
    }

    // Check/reset quota
    const now = new Date()
    const resetAt = new Date(apiKey.quota_reset_at)
    let quotaUsed = apiKey.quota_used || 0

    if (now >= resetAt) {
      quotaUsed = 0
      const nextReset = apiKey.quota_period === 'month'
        ? new Date(now.getFullYear(), now.getMonth() + 1, 1)
        : new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
      await db.from('api_keys').update({
        quota_used: 0,
        quota_reset_at: nextReset.toISOString(),
        last_used_at: now.toISOString(),
      }).eq('id', apiKey.id).execute()
    } else {
      if (quotaUsed >= (apiKey.quota_limit || 1000)) {
        return { valid: false, error: `Quota exceeded (${quotaUsed}/${apiKey.quota_limit})` }
      }
      await db.from('api_keys').update({
        quota_used: quotaUsed + 1,
        last_used_at: now.toISOString(),
      }).eq('id', apiKey.id).execute()
    }

    return { valid: true, familyId: apiKey.family_id, keyId: apiKey.id }
  } catch {
    return { valid: false, error: 'Internal error during key validation' }
  }
}
