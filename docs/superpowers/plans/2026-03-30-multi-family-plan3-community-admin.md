# Multi-Family: Plan 3 — Community, Admin Settings & Purge Cron

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build Community Discovery (`/families/community` with Clone flow), Admin System Settings (`/admin/system-settings` for plan limits + template families management), and the 30-day hard-delete cron job.

**Architecture:** Community page is a public-accessible Server Component (no login required to browse); Clone action is a Server Action with auth + limit check. Admin pages use `getIsAdmin()` guard + `createServiceRoleClient()` for `system_settings`. The cron route follows the existing `CRON_SECRET` Bearer auth pattern at `/api/cron/reminders`.

**Tech Stack:** Next.js 16 App Router, TypeScript strict, Supabase service role, Tailwind CSS 4, Lucide icons, Jest (pure helper tests only)

**Depends on:** Plan 1 (familyAuth utils, types) + Plan 2 (createFamily pattern, subscription query pattern)

---

## File Map

| File | Action | Responsibility |
|---|---|---|
| `apps/web/app/families/community/page.tsx` | Create | Community discovery listing — public, no auth required |
| `apps/web/app/families/community/loading.tsx` | Create | Loading skeleton |
| `apps/web/app/families/community/CloneFamilyButton.tsx` | Create | Client button that calls cloneFamily action |
| `apps/web/app/families/community/cloneHelpers.ts` | Create | Pure helper: `generateCloneSlug` |
| `apps/web/app/families/community/actions.ts` | Create | `cloneFamily(templateSlug)` server action |
| `apps/web/app/admin/system-settings/page.tsx` | Create | Admin wrapper: guard + fetch settings + template families |
| `apps/web/app/admin/system-settings/actions.ts` | Create | `updatePlanLimit`, `setFamilyTemplate` server actions |
| `apps/web/app/admin/system-settings/SystemSettingsClient.tsx` | Create | Client form: two tabs (plan limits + community families) |
| `apps/web/app/admin/page.tsx` | Modify | Add System Settings link to ADMIN_LINKS |
| `apps/web/app/api/cron/purge-families/route.ts` | Create | Cron: hard-delete families with deleted_at > 30 days |
| `__tests__/utils/cloneHelpers.test.ts` | Create | Unit tests for generateCloneSlug |

---

## Task 1: Community Discovery Page

**Files:**
- Create: `apps/web/app/families/community/page.tsx`
- Create: `apps/web/app/families/community/loading.tsx`

- [ ] **Step 1.1: Create the page**

```typescript
// apps/web/app/families/community/page.tsx
import { createServiceRoleClient } from '@/utils/supabase/api'
import { getUser } from '@/utils/supabase/queries'
import Link from 'next/link'
import { Users, Eye } from 'lucide-react'
import CloneFamilyButton from './CloneFamilyButton'

type TemplateFamilyRow = {
  id: string
  name: string
  slug: string
  description: string | null
  created_at: string
  memberCount: number
}

async function getTemplateFamilies(): Promise<TemplateFamilyRow[]> {
  const db = createServiceRoleClient()

  const { data: families } = await db
    .from('families')
    .select('id, name, slug, description, created_at')
    .eq('is_template', true)
    .eq('status', 'active')
    .order('name')

  if (!families || families.length === 0) return []

  const familyIds = families.map(f => f.id)
  const { data: memberRows } = await db
    .from('family_members')
    .select('family_id')
    .in('family_id', familyIds)

  const memberCounts = (memberRows ?? []).reduce<Record<string, number>>((acc, row) => {
    acc[row.family_id] = (acc[row.family_id] ?? 0) + 1
    return acc
  }, {})

  return families.map(f => ({ ...f, memberCount: memberCounts[f.id] ?? 0 }))
}

export default async function CommunityPage() {
  const [families, user] = await Promise.all([getTemplateFamilies(), getUser()])

  return (
    <main className="min-h-screen bg-stone-50 dark:bg-stone-900 p-6 sm:p-8">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-start justify-between mb-8">
          <div>
            <h1 className="text-2xl sm:text-3xl font-serif font-bold text-stone-800 dark:text-stone-100">
              Gia phả cộng đồng
            </h1>
            <p className="text-stone-500 dark:text-stone-400 text-sm mt-1">
              Khám phá các gia phả mẫu — xem tự do, hoặc clone về tài khoản của bạn
            </p>
          </div>
          <Link
            href="/families"
            className="text-xs text-stone-400 hover:text-amber-600 transition-colors shrink-0"
          >
            ← Gia phả của tôi
          </Link>
        </div>

        {families.length === 0 ? (
          <div className="text-center py-20 text-stone-400 dark:text-stone-500">
            <p className="text-lg">Chưa có gia phả cộng đồng nào.</p>
            <p className="text-sm mt-1">Hệ thống Admin sẽ thêm các gia phả mẫu tại đây.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {families.map(family => (
              <div
                key={family.id}
                className="flex flex-col bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 p-5"
              >
                <h3 className="font-semibold text-stone-800 dark:text-stone-100 mb-1 line-clamp-2">
                  {family.name}
                </h3>
                {family.description && (
                  <p className="text-sm text-stone-500 dark:text-stone-400 line-clamp-2 mb-3">
                    {family.description}
                  </p>
                )}
                <div className="flex items-center gap-1 text-xs text-stone-400 mt-auto mb-4">
                  <Users size={12} aria-hidden="true" />
                  <span>{family.memberCount} thành viên</span>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Link
                    href={`/public/${family.slug}/tree`}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-stone-600 dark:text-stone-300 bg-stone-100 dark:bg-stone-700 hover:bg-stone-200 dark:hover:bg-stone-600 rounded-lg transition-colors"
                  >
                    <Eye size={12} aria-hidden="true" /> Xem
                  </Link>
                  {user ? (
                    <CloneFamilyButton slug={family.slug} />
                  ) : (
                    <Link
                      href="/login"
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 hover:bg-amber-100 dark:hover:bg-amber-900/40 rounded-lg transition-colors"
                    >
                      Đăng nhập để clone
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  )
}
```

- [ ] **Step 1.2: Create loading skeleton**

```typescript
// apps/web/app/families/community/loading.tsx
export default function Loading() {
  return (
    <main className="min-h-screen bg-stone-50 dark:bg-stone-900 p-6 sm:p-8">
      <div className="max-w-5xl mx-auto animate-pulse">
        <div className="mb-8">
          <div className="h-8 w-56 bg-stone-200 dark:bg-stone-700 rounded mb-2" />
          <div className="h-4 w-80 bg-stone-200 dark:bg-stone-700 rounded" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <div key={i} className="bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 p-5 h-36" />
          ))}
        </div>
      </div>
    </main>
  )
}
```

- [ ] **Step 1.3: Verify TypeScript**

```bash
cd /home/dev/giapha-os && pnpm tsc --noEmit 2>&1 | grep -v "node_modules\|\.next\|__tests__" | head -20
```
Expected: 0 errors (CloneFamilyButton import will error until Task 2 creates the file — that's OK, implement Task 2 first if needed).

Note: Since `CloneFamilyButton` doesn't exist yet, create a placeholder so TS doesn't block:
```typescript
// apps/web/app/families/community/CloneFamilyButton.tsx  (placeholder, replaced in Task 2)
'use client'
export default function CloneFamilyButton({ slug }: { slug: string }) {
  return null
}
```

- [ ] **Step 1.4: Commit**

```bash
git add apps/web/app/families/community/
git commit -m "feat(community): add community discovery page with template family listing"
```

---

## Task 2: Clone Family Action (TDD)

**Files:**
- Create: `apps/web/app/families/community/cloneHelpers.ts`
- Create: `apps/web/app/families/community/actions.ts`
- Create: `apps/web/app/families/community/CloneFamilyButton.tsx` (replaces placeholder)
- Create: `__tests__/utils/cloneHelpers.test.ts`
- Also create root copy: `app/families/community/cloneHelpers.ts` (for Jest alias resolution)

- [ ] **Step 2.1: Write failing tests**

```typescript
// __tests__/utils/cloneHelpers.test.ts
import { generateCloneSlug } from '@/app/families/community/cloneHelpers'

describe('generateCloneSlug', () => {
  it('appends -copy- and a 6-char alphanumeric suffix', () => {
    const result = generateCloneSlug('ho-nguyen')
    expect(result).toMatch(/^ho-nguyen-copy-[a-z0-9]{6}$/)
  })

  it('generates different slugs on each call', () => {
    const s1 = generateCloneSlug('test')
    const s2 = generateCloneSlug('test')
    // Very low probability of collision (1 in 36^6 ≈ 2 billion)
    expect(s1).not.toBe(s2)
  })

  it('truncates long slugs so result fits within 102 chars', () => {
    const longSlug = 'a'.repeat(100)
    const result = generateCloneSlug(longSlug)
    // 90 base chars + '-copy-' (6) + 6 random = 102 max
    expect(result.length).toBeLessThanOrEqual(102)
    expect(result).toMatch(/-copy-[a-z0-9]{6}$/)
  })

  it('handles short slugs without truncation', () => {
    const result = generateCloneSlug('abc')
    expect(result.startsWith('abc-copy-')).toBe(true)
  })
})
```

- [ ] **Step 2.2: Run tests to verify they fail**

```bash
pnpm test __tests__/utils/cloneHelpers.test.ts 2>&1 | tail -5
```
Expected: `Cannot find module '@/app/families/community/cloneHelpers'`

- [ ] **Step 2.3: Create `apps/web/app/families/community/cloneHelpers.ts`**

```typescript
// apps/web/app/families/community/cloneHelpers.ts

/**
 * Generates a unique slug for a cloned family.
 * Appends '-copy-' followed by 6 random alphanumeric chars.
 * Truncates the original slug to 90 chars to keep total ≤ 102.
 */
export function generateCloneSlug(originalSlug: string): string {
  const suffix = Math.random().toString(36).slice(2, 8).padEnd(6, '0')
  const base = originalSlug.slice(0, 90)
  return `${base}-copy-${suffix}`
}
```

- [ ] **Step 2.4: Create root copy for Jest alias**

```typescript
// app/families/community/cloneHelpers.ts
// Root copy for Jest @/ alias resolution — keep in sync with apps/web/app/families/community/cloneHelpers.ts

/**
 * Generates a unique slug for a cloned family.
 * Appends '-copy-' followed by 6 random alphanumeric chars.
 * Truncates the original slug to 90 chars to keep total ≤ 102.
 */
export function generateCloneSlug(originalSlug: string): string {
  const suffix = Math.random().toString(36).slice(2, 8).padEnd(6, '0')
  const base = originalSlug.slice(0, 90)
  return `${base}-copy-${suffix}`
}
```

- [ ] **Step 2.5: Run tests to verify they pass**

```bash
pnpm test __tests__/utils/cloneHelpers.test.ts 2>&1 | tail -10
```
Expected: `Tests: 4 passed, 4 total`

- [ ] **Step 2.6: Create `apps/web/app/families/community/actions.ts`**

```typescript
// apps/web/app/families/community/actions.ts
'use server'

import { getUser } from '@/utils/supabase/queries'
import { getUserFamilies, getFamilyLimit, checkFamilyLimit } from '@/utils/familyAuth'
import { createServiceRoleClient } from '@/utils/supabase/api'
import { revalidatePath } from 'next/cache'
import { generateCloneSlug } from './cloneHelpers'

export async function cloneFamily(
  templateSlug: string
): Promise<{ error?: string; slug?: string }> {
  const user = await getUser()
  if (!user) return { error: 'Chưa đăng nhập' }

  const db = createServiceRoleClient()

  // Verify template exists and is active
  const { data: template } = await db
    .from('families')
    .select('id, name, slug, description, status, is_template')
    .eq('slug', templateSlug)
    .eq('is_template', true)
    .eq('status', 'active')
    .maybeSingle()

  if (!template) return { error: 'Không tìm thấy gia phả mẫu' }

  // Check family creation limit
  const { data: subscription } = await db
    .from('subscriptions')
    .select('plan')
    .eq('is_active', true)
    .maybeSingle()
  const plan = subscription?.plan ?? 'free'
  const limit = await getFamilyLimit(plan)
  const existing = await getUserFamilies(user.id)
  if (!checkFamilyLimit(existing.length, limit)) {
    return { error: `Bạn đã đạt giới hạn ${limit} gia phả cho gói ${plan}` }
  }

  // Generate unique slug (retry up to 3 times on collision)
  let finalSlug = generateCloneSlug(template.slug)
  for (let i = 0; i < 3; i++) {
    const { data: taken } = await db.from('families').select('id').eq('slug', finalSlug).maybeSingle()
    if (!taken) break
    finalSlug = generateCloneSlug(template.slug)
  }

  // Create clone
  const { data: family, error: familyError } = await db
    .from('families')
    .insert({
      name: template.name,
      slug: finalSlug,
      description: template.description,
      created_by: user.id,
      is_public: false,
      is_template: false,
      cloned_from: template.id,
      status: 'active',
    })
    .select('id, slug')
    .single()

  if (familyError || !family) {
    return { error: familyError?.message ?? 'Lỗi tạo gia phả' }
  }

  // Add creator as owner (service role bypasses RLS)
  const { error: memberError } = await db.from('family_members').insert({
    family_id: family.id,
    user_id: user.id,
    role: 'owner',
  })

  if (memberError) {
    await db.from('families').delete().eq('id', family.id)
    return { error: 'Lỗi thiết lập quyền sở hữu' }
  }

  revalidatePath('/families')
  return { slug: family.slug }
}
```

- [ ] **Step 2.7: Replace placeholder `CloneFamilyButton.tsx` with real implementation**

```typescript
// apps/web/app/families/community/CloneFamilyButton.tsx
'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { cloneFamily } from './actions'
import { Copy, Loader2 } from 'lucide-react'

export default function CloneFamilyButton({ slug }: { slug: string }) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleClone() {
    setLoading(true)
    setError('')
    const result = await cloneFamily(slug)
    setLoading(false)
    if (result.error) { setError(result.error); return }
    router.push(`/f/${result.slug}/dashboard`)
  }

  return (
    <div>
      <button
        type="button"
        onClick={handleClone}
        disabled={loading}
        className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 hover:bg-amber-100 dark:hover:bg-amber-900/40 rounded-lg transition-colors disabled:opacity-50"
      >
        {loading ? <Loader2 size={12} className="animate-spin" aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
        {loading ? 'Đang clone…' : 'Clone về'}
      </button>
      {error && <p className="text-xs text-red-500 mt-1 max-w-[140px]">{error}</p>}
    </div>
  )
}
```

- [ ] **Step 2.8: Verify TypeScript**

```bash
pnpm tsc --noEmit 2>&1 | grep -v "node_modules\|\.next\|__tests__" | head -20
```
Expected: 0 errors.

- [ ] **Step 2.9: Run all tests**

```bash
pnpm test 2>&1 | tail -10
```
Expected: All tests pass including `cloneHelpers.test.ts`.

- [ ] **Step 2.10: Commit**

```bash
git add apps/web/app/families/community/ app/families/community/ __tests__/utils/cloneHelpers.test.ts
git commit -m "feat(community): add clone family action with TDD helpers"
```

---

## Task 3: Admin System Settings

**Files:**
- Create: `apps/web/app/admin/system-settings/page.tsx`
- Create: `apps/web/app/admin/system-settings/actions.ts`
- Create: `apps/web/app/admin/system-settings/SystemSettingsClient.tsx`
- Modify: `apps/web/app/admin/page.tsx`

- [ ] **Step 3.1: Create server actions**

```typescript
// apps/web/app/admin/system-settings/actions.ts
'use server'

import { getIsAdmin } from '@/utils/supabase/queries'
import { createServiceRoleClient } from '@/utils/supabase/api'
import { revalidatePath } from 'next/cache'

export async function updatePlanLimit(
  plan: 'free' | 'pro' | 'enterprise',
  count: number | null
): Promise<{ error?: string }> {
  const isAdmin = await getIsAdmin()
  if (!isAdmin) return { error: 'Unauthorized' }

  const db = createServiceRoleClient()
  const key = `${plan}_plan_max_families`
  const { error } = await db
    .from('system_settings')
    .upsert({ key, value: { count }, updated_at: new Date().toISOString() })

  if (error) return { error: error.message }
  revalidatePath('/admin/system-settings')
  return {}
}

export async function setFamilyTemplate(
  familyId: string,
  isTemplate: boolean
): Promise<{ error?: string }> {
  const isAdmin = await getIsAdmin()
  if (!isAdmin) return { error: 'Unauthorized' }

  const db = createServiceRoleClient()
  const { error } = await db
    .from('families')
    .update({ is_template: isTemplate })
    .eq('id', familyId)

  if (error) return { error: error.message }
  revalidatePath('/admin/system-settings')
  revalidatePath('/families/community')
  return {}
}
```

- [ ] **Step 3.2: Create server wrapper page**

```typescript
// apps/web/app/admin/system-settings/page.tsx
import { getIsAdmin } from '@/utils/supabase/queries'
import { createServiceRoleClient } from '@/utils/supabase/api'
import { redirect } from 'next/navigation'
import { Settings } from 'lucide-react'
import SystemSettingsClient from './SystemSettingsClient'

type PlanLimits = {
  free: number | null
  pro: number | null
  enterprise: number | null
}

type TemplateFamilySummary = {
  id: string
  name: string
  slug: string
  memberCount: number
}

async function getPlanLimits(): Promise<PlanLimits> {
  const db = createServiceRoleClient()
  const { data } = await db
    .from('system_settings')
    .select('key, value')
    .in('key', ['free_plan_max_families', 'pro_plan_max_families', 'enterprise_plan_max_families'])

  const map: Record<string, number | null> = { free: 2, pro: 5, enterprise: null }
  for (const row of data ?? []) {
    const plan = row.key.replace('_plan_max_families', '') as 'free' | 'pro' | 'enterprise'
    map[plan] = (row.value as { count: number | null }).count
  }
  return map as PlanLimits
}

async function getTemplateFamilies(): Promise<TemplateFamilySummary[]> {
  const db = createServiceRoleClient()
  const { data: families } = await db
    .from('families')
    .select('id, name, slug')
    .eq('is_template', true)
    .order('name')

  if (!families || families.length === 0) return []

  const ids = families.map(f => f.id)
  const { data: memberRows } = await db
    .from('family_members')
    .select('family_id')
    .in('family_id', ids)

  const counts = (memberRows ?? []).reduce<Record<string, number>>((acc, r) => {
    acc[r.family_id] = (acc[r.family_id] ?? 0) + 1
    return acc
  }, {})

  return families.map(f => ({ ...f, memberCount: counts[f.id] ?? 0 }))
}

export default async function SystemSettingsPage() {
  const isAdmin = await getIsAdmin()
  if (!isAdmin) redirect('/dashboard')

  const [planLimits, templateFamilies] = await Promise.all([
    getPlanLimits(),
    getTemplateFamilies(),
  ])

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex items-center gap-3">
        <Settings className="size-6 text-stone-600" aria-hidden="true" />
        <div>
          <h1 className="text-2xl font-serif font-bold text-stone-900 dark:text-stone-100">
            System Settings
          </h1>
          <p className="text-sm text-stone-500 mt-0.5">
            Cấu hình giới hạn gia phả và gia phả cộng đồng
          </p>
        </div>
      </div>
      <SystemSettingsClient
        planLimits={planLimits}
        templateFamilies={templateFamilies}
      />
    </div>
  )
}
```

- [ ] **Step 3.3: Create `SystemSettingsClient.tsx`**

```typescript
// apps/web/app/admin/system-settings/SystemSettingsClient.tsx
'use client'

import { useState } from 'react'
import { updatePlanLimit, setFamilyTemplate } from './actions'
import { Save, Loader2, Trash2, ExternalLink } from 'lucide-react'
import Link from 'next/link'

type PlanLimits = { free: number | null; pro: number | null; enterprise: number | null }
type TemplateFamilySummary = { id: string; name: string; slug: string; memberCount: number }

interface Props {
  planLimits: PlanLimits
  templateFamilies: TemplateFamilySummary[]
}

export default function SystemSettingsClient({ planLimits, templateFamilies }: Props) {
  const [activeTab, setActiveTab] = useState<'limits' | 'community'>('limits')

  return (
    <div>
      {/* Tabs */}
      <div className="flex gap-1 border-b border-stone-200 dark:border-stone-700 mb-6">
        {(['limits', 'community'] as const).map(tab => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-px ${
              activeTab === tab
                ? 'border-amber-500 text-amber-700 dark:text-amber-400'
                : 'border-transparent text-stone-500 hover:text-stone-700 dark:hover:text-stone-300'
            }`}
          >
            {tab === 'limits' ? 'Giới hạn gia phả' : 'Gia phả cộng đồng'}
          </button>
        ))}
      </div>

      {activeTab === 'limits' && (
        <PlanLimitsTab initialLimits={planLimits} />
      )}
      {activeTab === 'community' && (
        <CommunityFamiliesTab families={templateFamilies} />
      )}
    </div>
  )
}

// ── Tab 1: Plan Limits ────────────────────────────────────────────────────────

function PlanLimitsTab({ initialLimits }: { initialLimits: PlanLimits }) {
  const [limits, setLimits] = useState({
    free: initialLimits.free?.toString() ?? '',
    pro: initialLimits.pro?.toString() ?? '',
    enterprise: initialLimits.enterprise?.toString() ?? '',
  })
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null)

  async function handleSave() {
    setSaving(true)
    setMessage(null)

    const plans: Array<'free' | 'pro' | 'enterprise'> = ['free', 'pro', 'enterprise']
    for (const plan of plans) {
      const raw = limits[plan].trim()
      const count = raw === '' ? null : parseInt(raw, 10)
      if (raw !== '' && (isNaN(count!) || count! < 0)) {
        setMessage({ type: 'error', text: `Giá trị không hợp lệ cho gói ${plan}` })
        setSaving(false)
        return
      }
      const result = await updatePlanLimit(plan, count)
      if (result.error) {
        setMessage({ type: 'error', text: result.error })
        setSaving(false)
        return
      }
    }

    setSaving(false)
    setMessage({ type: 'success', text: 'Đã lưu thành công. Có hiệu lực ngay.' })
  }

  const PLAN_LABELS: Record<'free' | 'pro' | 'enterprise', string> = {
    free: 'Free',
    pro: 'Pro',
    enterprise: 'Enterprise',
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-stone-500 dark:text-stone-400">
        Số gia phả tối đa mỗi người dùng được tạo. Để trống = không giới hạn.
      </p>

      {message && (
        <div className={`px-4 py-2 rounded-lg text-sm ${
          message.type === 'error'
            ? 'bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-400'
            : 'bg-green-50 text-green-700 dark:bg-green-900/20 dark:text-green-400'
        }`}>
          {message.text}
        </div>
      )}

      <div className="bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 divide-y divide-stone-100 dark:divide-stone-700">
        {(['free', 'pro', 'enterprise'] as const).map(plan => (
          <div key={plan} className="flex items-center gap-4 p-4">
            <span className="w-24 text-sm font-medium text-stone-700 dark:text-stone-300">
              {PLAN_LABELS[plan]}
            </span>
            <input
              type="number"
              min="1"
              value={limits[plan]}
              onChange={e => setLimits(l => ({ ...l, [plan]: e.target.value }))}
              placeholder="∞ không giới hạn"
              className="w-36 px-3 py-1.5 border border-stone-300 dark:border-stone-600 rounded-lg bg-white dark:bg-stone-700 text-stone-800 dark:text-stone-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={handleSave}
        disabled={saving}
        className="flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-colors"
      >
        {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} aria-hidden="true" />}
        {saving ? 'Đang lưu…' : 'Lưu cài đặt'}
      </button>
    </div>
  )
}

// ── Tab 2: Community Families ─────────────────────────────────────────────────

function CommunityFamiliesTab({ families: initialFamilies }: { families: TemplateFamilySummary[] }) {
  const [families, setFamilies] = useState(initialFamilies)
  const [removing, setRemoving] = useState<string | null>(null)
  const [error, setError] = useState('')

  async function handleRemoveTemplate(familyId: string) {
    setRemoving(familyId)
    setError('')
    const result = await setFamilyTemplate(familyId, false)
    setRemoving(null)
    if (result.error) { setError(result.error); return }
    setFamilies(f => f.filter(x => x.id !== familyId))
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-stone-500 dark:text-stone-400">
        Danh sách gia phả đang hiển thị trong trang cộng đồng (<code className="text-xs">/families/community</code>).
        Để thêm gia phả vào cộng đồng, vào trang quản lý của gia phả đó và bật cờ{' '}
        <code className="text-xs">is_template</code>.
      </p>

      {error && (
        <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
      )}

      {families.length === 0 ? (
        <p className="text-stone-400 text-sm py-4">Chưa có gia phả cộng đồng nào.</p>
      ) : (
        <div className="bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 divide-y divide-stone-100 dark:divide-stone-700">
          {families.map(f => (
            <div key={f.id} className="flex items-center gap-3 p-4">
              <div className="flex-1 min-w-0">
                <p className="font-medium text-stone-800 dark:text-stone-100 text-sm truncate">{f.name}</p>
                <p className="text-xs text-stone-400">/f/{f.slug} · {f.memberCount} thành viên</p>
              </div>
              <Link
                href={`/f/${f.slug}/dashboard`}
                className="p-1.5 text-stone-400 hover:text-amber-600 transition-colors"
                title="Mở dashboard"
              >
                <ExternalLink size={14} aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={() => handleRemoveTemplate(f.id)}
                disabled={removing === f.id}
                title="Bỏ khỏi cộng đồng"
                className="flex items-center gap-1 px-2.5 py-1 text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/40 rounded-lg transition-colors disabled:opacity-50"
              >
                {removing === f.id ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} aria-hidden="true" />}
                Bỏ khỏi cộng đồng
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
```

- [ ] **Step 3.4: Add System Settings link to admin page**

Read `apps/web/app/admin/page.tsx`. Add a new entry to `ADMIN_LINKS` and add `Settings` to the lucide-react import.

The current import line is:
```typescript
import { Cpu, CreditCard, BarChart3, Bell, ChevronRight } from "lucide-react";
```

Change to:
```typescript
import { Cpu, CreditCard, BarChart3, Bell, ChevronRight, Settings } from "lucide-react";
```

Add this entry to `ADMIN_LINKS` array (insert before the disabled analytics entry):
```typescript
  {
    href: "/admin/system-settings",
    icon: Settings,
    title: "System Settings",
    description: "Giới hạn gia phả theo plan và quản lý gia phả cộng đồng",
    color: "text-stone-600",
    bg: "bg-stone-100",
  },
```

- [ ] **Step 3.5: Verify TypeScript**

```bash
pnpm tsc --noEmit 2>&1 | grep -v "node_modules\|\.next\|__tests__" | head -20
```
Expected: 0 errors.

- [ ] **Step 3.6: Commit**

```bash
git add apps/web/app/admin/system-settings/ apps/web/app/admin/page.tsx
git commit -m "feat(admin): add System Settings page — plan limits and community families management"
```

---

## Task 4: Cron Purge Job

**Files:**
- Create: `apps/web/app/api/cron/purge-families/route.ts`

- [ ] **Step 4.1: Create the cron route**

```typescript
// apps/web/app/api/cron/purge-families/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createServiceRoleClient } from '@/utils/supabase/api'

function isAuthorized(req: NextRequest): boolean {
  const cronSecret = process.env.CRON_SECRET
  if (!cronSecret) return true // dev mode — no secret required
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

  const db = createServiceRoleClient()
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()

  // Find eligible families first (for logging)
  const { data: toDelete, error: fetchError } = await db
    .from('families')
    .select('id, name, slug, deleted_at')
    .eq('status', 'deleted')
    .lt('deleted_at', thirtyDaysAgo)

  if (fetchError) {
    console.error('[purge-families] fetch error:', fetchError)
    return NextResponse.json({ error: fetchError.message }, { status: 500 })
  }

  if (!toDelete || toDelete.length === 0) {
    return NextResponse.json({
      purged: 0,
      timestamp: new Date().toISOString(),
    })
  }

  const ids = toDelete.map(f => f.id)
  const { error: deleteError } = await db
    .from('families')
    .delete()
    .in('id', ids)

  if (deleteError) {
    console.error('[purge-families] delete error:', deleteError)
    return NextResponse.json({ error: deleteError.message }, { status: 500 })
  }

  const purged = toDelete.map(f => ({ id: f.id, slug: f.slug, deleted_at: f.deleted_at }))
  console.log(`[purge-families] Purged ${purged.length} families:`, purged.map(f => f.slug))

  return NextResponse.json({
    purged: purged.length,
    families: purged,
    timestamp: new Date().toISOString(),
  })
}
```

- [ ] **Step 4.2: Verify TypeScript**

```bash
pnpm tsc --noEmit 2>&1 | grep -v "node_modules\|\.next\|__tests__" | head -20
```
Expected: 0 errors.

- [ ] **Step 4.3: Commit**

```bash
git add "apps/web/app/api/cron/purge-families/route.ts"
git commit -m "feat(cron): add purge-families job — hard-delete after 30-day grace period"
```

---

## Task 5: Final Verification

- [ ] **Step 5.1: Full test suite**

```bash
pnpm test 2>&1 | tail -20
```
Expected: All suites pass, including `cloneHelpers.test.ts`, `wizardHelpers.test.ts`, `familyAuth.test.ts`.

- [ ] **Step 5.2: TypeScript strict check**

```bash
pnpm tsc --noEmit 2>&1 | grep -v "node_modules\|\.next\|__tests__" | head -20
```
Expected: 0 errors.

- [ ] **Step 5.3: Lint all new files**

```bash
npx eslint \
  apps/web/app/families/community/page.tsx \
  apps/web/app/families/community/loading.tsx \
  apps/web/app/families/community/CloneFamilyButton.tsx \
  apps/web/app/families/community/cloneHelpers.ts \
  apps/web/app/families/community/actions.ts \
  apps/web/app/admin/system-settings/page.tsx \
  apps/web/app/admin/system-settings/actions.ts \
  apps/web/app/admin/system-settings/SystemSettingsClient.tsx \
  apps/web/app/admin/page.tsx \
  "apps/web/app/api/cron/purge-families/route.ts" \
  --max-warnings=0 2>&1
```
Expected: No output (0 errors, 0 warnings).

- [ ] **Step 5.4: Verify all new files exist**

```bash
ls \
  apps/web/app/families/community/page.tsx \
  apps/web/app/families/community/loading.tsx \
  apps/web/app/families/community/CloneFamilyButton.tsx \
  apps/web/app/families/community/cloneHelpers.ts \
  apps/web/app/families/community/actions.ts \
  apps/web/app/admin/system-settings/page.tsx \
  apps/web/app/admin/system-settings/actions.ts \
  apps/web/app/admin/system-settings/SystemSettingsClient.tsx \
  "apps/web/app/api/cron/purge-families/route.ts" \
  __tests__/utils/cloneHelpers.test.ts
```
Expected: All 10 files listed without error.

- [ ] **Step 5.5: Git log**

```bash
git log --oneline bf2c2ab..HEAD
```
Expected: 4+ commits from this plan.

---

## What's NOT in this plan (future work)

- **"Xin gia nhập" (join requests):** Requires a new `join_requests` DB table and approval flow — scoped to Plan 4.
- **Per-family search/filter on community page:** Text search and province filter — can be added as a client-side filter component on top of the existing listing.
- **Vercel Cron config:** Add `purge-families` to `vercel.json` cron config — manual step by the developer.
- **Mark family as template from family settings:** Add `is_template` toggle to `/f/[slug]/settings` — can be added later.
