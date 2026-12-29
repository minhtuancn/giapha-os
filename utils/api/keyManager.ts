import { randomBytes, createHash } from 'crypto'
import { getDb } from "@/lib/db"
import { prisma } from "@/lib/db/prisma-client"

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

export interface UsedKey {
  id: string
  familyId: string
  permissions: string[]
}
export type KeyProblem = 'invalid' | 'quota'

/**
 * Finds the family a key belongs to and counts one use of it. Counting and
 * checking are one statement, so requests at the same time cannot pass the limit.
 */
export async function takeApiKey(request: Request): Promise<UsedKey | KeyProblem> {
  const key = /^Bearer\s+([0-9a-f]{64})$/i.exec(request.headers.get('Authorization') ?? '')?.[1]
  if (!key) return 'invalid'
  const hash = hashKey(key.toLowerCase())
  const rows = (await prisma.$queryRaw`
    UPDATE api_keys k SET
      quota_used = CASE WHEN k.quota_reset_at <= now() THEN 1 ELSE k.quota_used + 1 END,
      quota_reset_at = CASE
        WHEN k.quota_reset_at > now() THEN k.quota_reset_at
        WHEN k.quota_period = 'month' THEN date_trunc('month', now()) + interval '1 month'
        ELSE date_trunc('day', now()) + interval '1 day' END,
      last_used_at = now()
    FROM families f
    WHERE k.key_hash = ${hash} AND k.is_active AND (k.expires_at IS NULL OR k.expires_at > now())
      AND f.id = k.family_id AND f.deleted_at IS NULL AND f.status = 'active'
      AND (k.quota_reset_at <= now() OR k.quota_used < k.quota_limit)
    RETURNING k.id::text AS id, k.family_id::text AS "familyId", k.permissions`) as UsedKey[]
  if (rows[0]) return rows[0]
  const { data } = await getDb().from('api_keys').select('quota_used, quota_limit').eq('key_hash', hash).eq('is_active', true).maybeSingle()
  return data && data.quota_used >= data.quota_limit ? 'quota' : 'invalid'
}
