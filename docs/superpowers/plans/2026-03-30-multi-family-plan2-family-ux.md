# Multi-Family: Plan 2 — Family Management UX Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the user-facing family management UI — My Families hub, Onboarding Wizard, Family Dashboard, and Archive/Delete flow.

**Architecture:** Server Components for all data-fetching pages; a single `'use client'` WizardClient for the multi-step form. Server Actions handle all mutations (createFamily, archiveFamily, requestDeleteFamily) using `createServiceRoleClient()` to bypass RLS for initial membership creation. The existing `/dashboard/*` pages are left untouched; `/f/[slug]/dashboard` is a new family-scoped hub that links to them.

**Tech Stack:** Next.js 16 App Router, TypeScript strict, Supabase (service role for mutations), Tailwind CSS 4, Lucide icons, Jest (pure function tests only)

**Depends on:** Plan 1 — `utils/familyAuth.ts`, `Family`/`FamilyWithRole` types, `app/f/[slug]/layout.tsx` auth guard

---

## File Map

| File | Action | Responsibility |
|---|---|---|
| `apps/web/app/families/page.tsx` | Create | My Families hub — list user's families, empty state, redirect new users |
| `apps/web/app/families/new/page.tsx` | Create | Thin server wrapper that renders WizardClient |
| `apps/web/app/families/new/WizardClient.tsx` | Create | 4-step wizard — client component with localStorage draft |
| `apps/web/app/families/new/actions.ts` | Create | `createFamily` server action + `checkSlugAvailable` |
| `apps/web/app/families/new/wizardHelpers.ts` | Create | Pure helpers: `getDefaultName`, `validateStep` |
| `apps/web/app/f/[slug]/dashboard/page.tsx` | Modify | Replace scaffold with real family hub |
| `apps/web/app/f/[slug]/settings/delete/page.tsx` | Create | Archive / Delete confirmation UI |
| `apps/web/app/f/[slug]/settings/delete/actions.ts` | Create | `archiveFamily`, `requestDeleteFamily` server actions |
| `apps/web/app/dashboard/page.tsx` | Modify | Add backward compat redirect → `/families` |
| `__tests__/utils/wizardHelpers.test.ts` | Create | Unit tests for wizard pure helpers |

---

## Task 1: My Families Page

**Files:**
- Create: `apps/web/app/families/page.tsx`

- [ ] **Step 1.1: Create the page**

```typescript
// apps/web/app/families/page.tsx
import { getUserFamilies } from '@/utils/familyAuth'
import { getUser } from '@/utils/supabase/queries'
import { FamilyWithRole } from '@/types'
import { PlusCircle, Users, Crown, Shield, Pencil } from 'lucide-react'
import Link from 'next/link'
import { redirect } from 'next/navigation'

const ROLE_LABELS: Record<string, string> = {
  owner: 'Chủ sở hữu',
  admin: 'Quản trị',
  editor: 'Biên tập',
  member: 'Thành viên',
}

const ROLE_COLORS: Record<string, string> = {
  owner: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
  admin: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  editor: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  member: 'bg-stone-100 text-stone-600 dark:bg-stone-700 dark:text-stone-300',
}

function FamilyCard({ family }: { family: FamilyWithRole }) {
  return (
    <Link
      href={`/f/${family.slug}/dashboard`}
      className="block bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 p-5 hover:border-amber-400 hover:shadow-md transition-all group"
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <h3 className="font-semibold text-stone-800 dark:text-stone-100 group-hover:text-amber-700 dark:group-hover:text-amber-400 transition-colors line-clamp-2">
          {family.name}
        </h3>
        <span className={`text-xs px-2 py-0.5 rounded-full shrink-0 ${ROLE_COLORS[family.my_role]}`}>
          {ROLE_LABELS[family.my_role]}
        </span>
      </div>
      {family.description && (
        <p className="text-sm text-stone-500 dark:text-stone-400 line-clamp-2 mb-3">
          {family.description}
        </p>
      )}
      <div className="flex items-center gap-1 text-xs text-stone-400 mt-auto">
        <Users size={12} />
        <span className="font-mono text-stone-400">/f/{family.slug}</span>
      </div>
    </Link>
  )
}

export default async function MyFamiliesPage() {
  const user = await getUser()
  if (!user) redirect('/login')

  const families = await getUserFamilies(user.id)

  // First-time user — force onboarding wizard
  if (families.length === 0) {
    redirect('/families/new')
  }

  const myFamilies = families.filter(f => f.my_role === 'owner' || f.my_role === 'admin')
  const joinedFamilies = families.filter(f => f.my_role === 'editor' || f.my_role === 'member')

  return (
    <main className="min-h-screen bg-stone-50 dark:bg-stone-900 p-6 sm:p-8">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl sm:text-3xl font-serif font-bold text-stone-800 dark:text-stone-100">
              Gia phả của tôi
            </h1>
            <p className="text-stone-500 dark:text-stone-400 text-sm mt-1">
              {families.length} gia phả đang tham gia
            </p>
          </div>
          <Link
            href="/families/new"
            className="flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium rounded-lg transition-colors"
          >
            <PlusCircle size={16} />
            Tạo gia phả mới
          </Link>
        </div>

        {myFamilies.length > 0 && (
          <section className="mb-8">
            <h2 className="flex items-center gap-2 text-xs font-semibold text-stone-400 uppercase tracking-wider mb-4">
              <Crown size={12} /> Gia phả tôi quản lý
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {myFamilies.map(f => <FamilyCard key={f.id} family={f} />)}
            </div>
          </section>
        )}

        {joinedFamilies.length > 0 && (
          <section>
            <h2 className="flex items-center gap-2 text-xs font-semibold text-stone-400 uppercase tracking-wider mb-4">
              <Users size={12} /> Gia phả đã tham gia
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {joinedFamilies.map(f => <FamilyCard key={f.id} family={f} />)}
            </div>
          </section>
        )}
      </div>
    </main>
  )
}
```

- [ ] **Step 1.2: Verify TypeScript**

```bash
cd /home/dev/giapha-os && pnpm tsc --noEmit 2>&1 | head -10
```
Expected: 0 errors.

- [ ] **Step 1.3: Commit**

```bash
git add apps/web/app/families/page.tsx
git commit -m "feat(families): add My Families hub page"
```

---

## Task 2: Wizard Helpers + Server Action (TDD)

**Files:**
- Create: `apps/web/app/families/new/wizardHelpers.ts`
- Create: `apps/web/app/families/new/actions.ts`
- Create: `__tests__/utils/wizardHelpers.test.ts`

- [ ] **Step 2.1: Write failing tests**

```typescript
// __tests__/utils/wizardHelpers.test.ts
import { getDefaultFamilyName, validateStep } from '@/app/families/new/wizardHelpers'

describe('getDefaultFamilyName', () => {
  it('returns suggested name for noi type', () => {
    expect(getDefaultFamilyName('noi', 'Nguyễn Văn A')).toBe('Họ nội - Nguyễn Văn A')
  })

  it('returns suggested name for ngoai type', () => {
    expect(getDefaultFamilyName('ngoai', 'Trần Thị B')).toBe('Họ ngoại - Trần Thị B')
  })

  it('returns suggested name for vo_chong type', () => {
    expect(getDefaultFamilyName('vo_chong', 'Nguyễn Văn A')).toBe('Gia phả - Nguyễn Văn A')
  })

  it('returns empty string for custom type', () => {
    expect(getDefaultFamilyName('custom', 'Nguyễn Văn A')).toBe('')
  })

  it('returns empty string when no user name', () => {
    expect(getDefaultFamilyName('noi', '')).toBe('')
  })
})

describe('validateStep', () => {
  it('step 1 fails when no type selected', () => {
    expect(validateStep(1, { type: '', name: '', slug: '', description: '', hometown: '', founderName: '', founderGender: '', founderBirthYear: '', founderDeathYear: '', inviteEmails: '' })).toBe('Vui lòng chọn loại gia phả')
  })

  it('step 1 passes when type is selected', () => {
    expect(validateStep(1, { type: 'noi', name: '', slug: '', description: '', hometown: '', founderName: '', founderGender: '', founderBirthYear: '', founderDeathYear: '', inviteEmails: '' })).toBeNull()
  })

  it('step 2 fails when name is empty', () => {
    expect(validateStep(2, { type: 'noi', name: '', slug: '', description: '', hometown: '', founderName: '', founderGender: '', founderBirthYear: '', founderDeathYear: '', inviteEmails: '' })).toBe('Tên gia phả không được để trống')
  })

  it('step 2 fails when name is too short', () => {
    expect(validateStep(2, { type: 'noi', name: 'AB', slug: '', description: '', hometown: '', founderName: '', founderGender: '', founderBirthYear: '', founderDeathYear: '', inviteEmails: '' })).toBe('Tên gia phả phải có ít nhất 3 ký tự')
  })

  it('step 2 passes with valid name', () => {
    expect(validateStep(2, { type: 'noi', name: 'Họ Nguyễn', slug: '', description: '', hometown: '', founderName: '', founderGender: '', founderBirthYear: '', founderDeathYear: '', inviteEmails: '' })).toBeNull()
  })

  it('step 3 passes when founder name is empty (optional)', () => {
    expect(validateStep(3, { type: 'noi', name: 'Họ Nguyễn', slug: '', description: '', hometown: '', founderName: '', founderGender: '', founderBirthYear: '', founderDeathYear: '', inviteEmails: '' })).toBeNull()
  })

  it('step 4 always passes (invite is optional)', () => {
    expect(validateStep(4, { type: 'noi', name: 'Họ Nguyễn', slug: '', description: '', hometown: '', founderName: '', founderGender: '', founderBirthYear: '', founderDeathYear: '', inviteEmails: '' })).toBeNull()
  })
})
```

- [ ] **Step 2.2: Run tests to verify they fail**

```bash
pnpm test -- --testPathPattern="wizardHelpers" 2>&1 | tail -5
```
Expected: `Cannot find module '@/app/families/new/wizardHelpers'`

- [ ] **Step 2.3: Create `apps/web/app/families/new/wizardHelpers.ts`**

```typescript
// apps/web/app/families/new/wizardHelpers.ts

export interface WizardData {
  type: 'noi' | 'ngoai' | 'vo_chong' | 'custom' | ''
  name: string
  slug: string
  description: string
  hometown: string
  founderName: string
  founderGender: 'male' | 'female' | ''
  founderBirthYear: string
  founderDeathYear: string
  inviteEmails: string
}

export const WIZARD_DRAFT_KEY = 'giapha_wizard_draft'

const TYPE_PREFIXES: Record<string, string> = {
  noi: 'Họ nội',
  ngoai: 'Họ ngoại',
  vo_chong: 'Gia phả',
}

/**
 * Generate a suggested family name based on type + user's display name.
 * Returns '' for 'custom' type or when userName is empty.
 */
export function getDefaultFamilyName(type: string, userName: string): string {
  if (!userName || type === 'custom') return ''
  const prefix = TYPE_PREFIXES[type]
  if (!prefix) return ''
  return `${prefix} - ${userName}`
}

/**
 * Validate wizard step data. Returns error message string or null if valid.
 */
export function validateStep(step: number, data: WizardData): string | null {
  if (step === 1) {
    if (!data.type) return 'Vui lòng chọn loại gia phả'
    return null
  }
  if (step === 2) {
    if (!data.name.trim()) return 'Tên gia phả không được để trống'
    if (data.name.trim().length < 3) return 'Tên gia phả phải có ít nhất 3 ký tự'
    return null
  }
  // Steps 3 and 4 are fully optional
  return null
}
```

- [ ] **Step 2.4: Run tests to verify they pass**

```bash
pnpm test -- --testPathPattern="wizardHelpers" 2>&1 | tail -10
```
Expected: `Tests: 9 passed, 9 total`

- [ ] **Step 2.5: Create `apps/web/app/families/new/actions.ts`**

```typescript
// apps/web/app/families/new/actions.ts
'use server'

import { getUser } from '@/utils/supabase/queries'
import { getUserFamilies, getFamilyLimit, slugify, checkFamilyLimit } from '@/utils/familyAuth'
import { createServiceRoleClient } from '@/utils/supabase/api'
import { revalidatePath } from 'next/cache'

export interface CreateFamilyInput {
  name: string
  slug: string
  description?: string
  hometown?: string
}

export async function checkSlugAvailable(slug: string): Promise<boolean> {
  const db = createServiceRoleClient()
  const { data } = await db.from('families').select('id').eq('slug', slug).maybeSingle()
  return data === null
}

export async function createFamily(
  input: CreateFamilyInput
): Promise<{ error?: string; slug?: string }> {
  const user = await getUser()
  if (!user) return { error: 'Chưa đăng nhập' }

  // Check family creation limit
  const db = createServiceRoleClient()
  const { data: profile } = await db
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()
  const plan = profile?.role === 'admin' ? 'enterprise' : 'free'
  const limit = await getFamilyLimit(plan)
  const existing = await getUserFamilies(user.id)
  if (!checkFamilyLimit(existing.length, limit)) {
    return { error: `Bạn đã đạt giới hạn ${limit} gia phả cho gói ${plan}` }
  }

  // Validate slug uniqueness
  const finalSlug = input.slug || slugify(input.name)
  if (!finalSlug) return { error: 'Không thể tạo slug từ tên gia phả' }

  const slugFree = await checkSlugAvailable(finalSlug)
  if (!slugFree) return { error: 'Địa chỉ URL này đã được sử dụng, vui lòng chọn tên khác' }

  // Create the family record
  const { data: family, error: familyError } = await db
    .from('families')
    .insert({
      name: input.name.trim(),
      slug: finalSlug,
      description: input.description?.trim() || null,
      created_by: user.id,
      is_public: false,
      is_template: false,
      status: 'active',
    })
    .select('id, slug')
    .single()

  if (familyError || !family) {
    return { error: familyError?.message ?? 'Lỗi tạo gia phả' }
  }

  // Add creator as owner (service role bypasses RLS chicken-and-egg)
  const { error: memberError } = await db.from('family_members').insert({
    family_id: family.id,
    user_id: user.id,
    role: 'owner',
  })

  if (memberError) {
    // Rollback family if membership insert fails
    await db.from('families').delete().eq('id', family.id)
    return { error: 'Lỗi thiết lập quyền sở hữu' }
  }

  revalidatePath('/families')
  return { slug: family.slug }
}
```

- [ ] **Step 2.6: Verify TypeScript**

```bash
pnpm tsc --noEmit 2>&1 | head -10
```
Expected: 0 errors.

- [ ] **Step 2.7: Commit**

```bash
git add apps/web/app/families/new/wizardHelpers.ts apps/web/app/families/new/actions.ts __tests__/utils/wizardHelpers.test.ts
git commit -m "feat(families): add wizard helpers, createFamily server action (TDD)"
```

---

## Task 3: Onboarding Wizard UI

**Files:**
- Create: `apps/web/app/families/new/page.tsx`
- Create: `apps/web/app/families/new/WizardClient.tsx`

- [ ] **Step 3.1: Create server wrapper `apps/web/app/families/new/page.tsx`**

```typescript
// apps/web/app/families/new/page.tsx
import { getUser } from '@/utils/supabase/queries'
import { redirect } from 'next/navigation'
import WizardClient from './WizardClient'

export default async function NewFamilyPage() {
  const user = await getUser()
  if (!user) redirect('/login')

  // Pass user display info to suggest a family name in step 1
  const userName = user.user_metadata?.full_name ?? user.email?.split('@')[0] ?? ''

  return <WizardClient userName={userName} />
}
```

- [ ] **Step 3.2: Create `apps/web/app/families/new/WizardClient.tsx`**

```typescript
// apps/web/app/families/new/WizardClient.tsx
'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { slugify } from '@/utils/familyAuth'
import { createFamily, checkSlugAvailable } from './actions'
import { WizardData, WIZARD_DRAFT_KEY, getDefaultFamilyName, validateStep } from './wizardHelpers'
import { ArrowLeft, ArrowRight, Check, Loader2 } from 'lucide-react'

const EMPTY_DATA: WizardData = {
  type: '',
  name: '',
  slug: '',
  description: '',
  hometown: '',
  founderName: '',
  founderGender: '',
  founderBirthYear: '',
  founderDeathYear: '',
  inviteEmails: '',
}

const TYPE_OPTIONS = [
  { value: 'noi',      label: 'Họ nội',         desc: 'Dòng họ bên nội (cha)' },
  { value: 'ngoai',    label: 'Họ ngoại',        desc: 'Dòng họ bên ngoại (mẹ)' },
  { value: 'vo_chong', label: 'Họ vợ/chồng',    desc: 'Dòng họ bên vợ hoặc chồng' },
  { value: 'custom',   label: 'Tùy chỉnh',       desc: 'Nhập tên gia phả tự do' },
]

export default function WizardClient({ userName }: { userName: string }) {
  const router = useRouter()
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1)
  const [data, setData] = useState<WizardData>(EMPTY_DATA)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [slugStatus, setSlugStatus] = useState<'idle' | 'checking' | 'taken' | 'free'>('idle')

  // Load draft from localStorage on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem(WIZARD_DRAFT_KEY)
      if (saved) setData(JSON.parse(saved))
    } catch {}
  }, [])

  // Save draft to localStorage on every change
  useEffect(() => {
    try {
      localStorage.setItem(WIZARD_DRAFT_KEY, JSON.stringify(data))
    } catch {}
  }, [data])

  // Auto-generate name when type changes
  useEffect(() => {
    if (data.type && data.name === '') {
      const suggested = getDefaultFamilyName(data.type, userName)
      if (suggested) {
        setData(d => ({ ...d, name: suggested, slug: slugify(suggested) }))
      }
    }
  }, [data.type]) // eslint-disable-line react-hooks/exhaustive-deps

  // Check slug availability with debounce
  useEffect(() => {
    if (!data.slug) { setSlugStatus('idle'); return }
    setSlugStatus('checking')
    const timer = setTimeout(async () => {
      const available = await checkSlugAvailable(data.slug)
      setSlugStatus(available ? 'free' : 'taken')
    }, 500)
    return () => clearTimeout(timer)
  }, [data.slug])

  function update(field: keyof WizardData, value: string) {
    setData(d => {
      const next = { ...d, [field]: value }
      // Auto-sync slug when name changes (only if slug hasn't been manually edited)
      if (field === 'name' && d.slug === slugify(d.name)) {
        next.slug = slugify(value)
      }
      return next
    })
    setError('')
  }

  function goNext() {
    const err = validateStep(step, data)
    if (err) { setError(err); return }
    setError('')
    setStep(s => (s + 1) as typeof step)
  }

  function goBack() {
    setError('')
    setStep(s => (s - 1) as typeof step)
  }

  async function handleSubmit() {
    const err = validateStep(step, data)
    if (err) { setError(err); return }
    if (slugStatus === 'taken') { setError('Địa chỉ URL đã được sử dụng'); return }

    setLoading(true)
    const result = await createFamily({
      name: data.name,
      slug: data.slug || slugify(data.name),
      description: data.description,
      hometown: data.hometown,
    })
    setLoading(false)

    if (result.error) { setError(result.error); return }

    localStorage.removeItem(WIZARD_DRAFT_KEY)
    router.push(`/f/${result.slug}/dashboard`)
  }

  const STEP_LABELS = ['Loại gia phả', 'Thông tin', 'Thủy tổ', 'Mời thành viên']

  return (
    <main className="min-h-screen bg-stone-50 dark:bg-stone-900 flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        {/* Progress */}
        <div className="flex items-center gap-2 mb-8">
          {STEP_LABELS.map((label, i) => (
            <div key={i} className="flex items-center gap-2 flex-1">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                step > i + 1 ? 'bg-green-500 text-white' :
                step === i + 1 ? 'bg-amber-600 text-white' :
                'bg-stone-200 dark:bg-stone-700 text-stone-400'
              }`}>
                {step > i + 1 ? <Check size={12} /> : i + 1}
              </div>
              <span className={`text-xs hidden sm:block ${step === i + 1 ? 'text-stone-700 dark:text-stone-200 font-medium' : 'text-stone-400'}`}>
                {label}
              </span>
              {i < 3 && <div className="h-px flex-1 bg-stone-200 dark:bg-stone-700" />}
            </div>
          ))}
        </div>

        <div className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 p-6 shadow-sm">
          {/* Step 1 */}
          {step === 1 && (
            <div>
              <h2 className="text-xl font-bold text-stone-800 dark:text-stone-100 mb-1">Loại gia phả</h2>
              <p className="text-sm text-stone-500 mb-6">Chọn loại gia phả bạn muốn tạo</p>
              <div className="grid grid-cols-2 gap-3">
                {TYPE_OPTIONS.map(opt => (
                  <button
                    key={opt.value}
                    onClick={() => update('type', opt.value)}
                    className={`p-4 rounded-xl border-2 text-left transition-all ${
                      data.type === opt.value
                        ? 'border-amber-500 bg-amber-50 dark:bg-amber-900/20'
                        : 'border-stone-200 dark:border-stone-600 hover:border-amber-300'
                    }`}
                  >
                    <div className="font-semibold text-sm text-stone-800 dark:text-stone-100">{opt.label}</div>
                    <div className="text-xs text-stone-500 mt-1">{opt.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Step 2 */}
          {step === 2 && (
            <div>
              <h2 className="text-xl font-bold text-stone-800 dark:text-stone-100 mb-1">Thông tin gia phả</h2>
              <p className="text-sm text-stone-500 mb-6">Đặt tên và địa chỉ URL cho gia phả</p>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-stone-700 dark:text-stone-300 mb-1">Tên gia phả *</label>
                  <input
                    type="text"
                    value={data.name}
                    onChange={e => update('name', e.target.value)}
                    placeholder="VD: Họ Nguyễn - Ninh Bình"
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-600 rounded-lg bg-white dark:bg-stone-700 text-stone-800 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-stone-700 dark:text-stone-300 mb-1">
                    Địa chỉ URL
                    {slugStatus === 'checking' && <span className="ml-2 text-xs text-stone-400">Đang kiểm tra…</span>}
                    {slugStatus === 'free' && <span className="ml-2 text-xs text-green-600">✓ Có thể dùng</span>}
                    {slugStatus === 'taken' && <span className="ml-2 text-xs text-red-500">✗ Đã được dùng</span>}
                  </label>
                  <div className="flex items-center gap-1">
                    <span className="text-sm text-stone-400 shrink-0">/f/</span>
                    <input
                      type="text"
                      value={data.slug}
                      onChange={e => update('slug', e.target.value.toLowerCase().replace(/[^a-z0-9-àáâãèéêìíòóôõùúýăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ-]/g, ''))}
                      className="flex-1 px-3 py-2 border border-stone-300 dark:border-stone-600 rounded-lg bg-white dark:bg-stone-700 text-stone-800 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-stone-700 dark:text-stone-300 mb-1">Mô tả ngắn</label>
                  <textarea
                    value={data.description}
                    onChange={e => update('description', e.target.value)}
                    rows={2}
                    placeholder="Giới thiệu ngắn về dòng họ…"
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-600 rounded-lg bg-white dark:bg-stone-700 text-stone-800 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500 resize-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-stone-700 dark:text-stone-300 mb-1">Địa phương gốc</label>
                  <input
                    type="text"
                    value={data.hometown}
                    onChange={e => update('hometown', e.target.value)}
                    placeholder="VD: Ninh Bình, Nam Định…"
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-600 rounded-lg bg-white dark:bg-stone-700 text-stone-800 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Step 3 */}
          {step === 3 && (
            <div>
              <h2 className="text-xl font-bold text-stone-800 dark:text-stone-100 mb-1">Người sáng lập (Thủy tổ)</h2>
              <p className="text-sm text-stone-500 mb-6">Tùy chọn — có thể thêm sau trong dashboard</p>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-stone-700 dark:text-stone-300 mb-1">Họ và tên</label>
                  <input
                    type="text"
                    value={data.founderName}
                    onChange={e => update('founderName', e.target.value)}
                    placeholder="Tên người sáng lập dòng họ"
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-600 rounded-lg bg-white dark:bg-stone-700 text-stone-800 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-stone-700 dark:text-stone-300 mb-1">Giới tính</label>
                    <select
                      value={data.founderGender}
                      onChange={e => update('founderGender', e.target.value)}
                      className="w-full px-3 py-2 border border-stone-300 dark:border-stone-600 rounded-lg bg-white dark:bg-stone-700 text-stone-800 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    >
                      <option value="">--</option>
                      <option value="male">Nam</option>
                      <option value="female">Nữ</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-stone-700 dark:text-stone-300 mb-1">Năm sinh</label>
                    <input
                      type="number"
                      value={data.founderBirthYear}
                      onChange={e => update('founderBirthYear', e.target.value)}
                      placeholder="VD: 1920"
                      min="1000" max={new Date().getFullYear()}
                      className="w-full px-3 py-2 border border-stone-300 dark:border-stone-600 rounded-lg bg-white dark:bg-stone-700 text-stone-800 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-stone-700 dark:text-stone-300 mb-1">Năm mất</label>
                    <input
                      type="number"
                      value={data.founderDeathYear}
                      onChange={e => update('founderDeathYear', e.target.value)}
                      placeholder="VD: 1990"
                      min="1000" max={new Date().getFullYear()}
                      className="w-full px-3 py-2 border border-stone-300 dark:border-stone-600 rounded-lg bg-white dark:bg-stone-700 text-stone-800 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 4 */}
          {step === 4 && (
            <div>
              <h2 className="text-xl font-bold text-stone-800 dark:text-stone-100 mb-1">Mời thành viên</h2>
              <p className="text-sm text-stone-500 mb-6">Tùy chọn — có thể mời sau trong cài đặt</p>
              <div>
                <label className="block text-sm font-medium text-stone-700 dark:text-stone-300 mb-1">
                  Địa chỉ email (mỗi dòng một địa chỉ)
                </label>
                <textarea
                  value={data.inviteEmails}
                  onChange={e => update('inviteEmails', e.target.value)}
                  rows={4}
                  placeholder="nguyen.van.a@example.com&#10;tran.thi.b@example.com"
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-600 rounded-lg bg-white dark:bg-stone-700 text-stone-800 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500 resize-none font-mono text-sm"
                />
              </div>
              <p className="text-xs text-stone-400 mt-2">
                Lời mời sẽ được gửi qua email sau khi gia phả được tạo (tính năng sắp ra mắt).
              </p>
            </div>
          )}

          {/* Error */}
          {error && (
            <p className="mt-4 text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 px-3 py-2 rounded-lg">
              {error}
            </p>
          )}

          {/* Navigation */}
          <div className="flex items-center justify-between mt-6 pt-4 border-t border-stone-100 dark:border-stone-700">
            <button
              onClick={step === 1 ? () => router.push('/families') : goBack}
              className="flex items-center gap-2 text-sm text-stone-500 hover:text-stone-700 dark:hover:text-stone-200 transition-colors"
            >
              <ArrowLeft size={16} />
              {step === 1 ? 'Hủy' : 'Quay lại'}
            </button>

            {step < 4 ? (
              <button
                onClick={goNext}
                className="flex items-center gap-2 px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium rounded-lg transition-colors"
              >
                Tiếp theo <ArrowRight size={16} />
              </button>
            ) : (
              <button
                onClick={handleSubmit}
                disabled={loading || slugStatus === 'taken'}
                className="flex items-center gap-2 px-5 py-2 bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-colors"
              >
                {loading ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                {loading ? 'Đang tạo…' : 'Tạo gia phả'}
              </button>
            )}
          </div>

          {/* Skip step 3/4 */}
          {(step === 3 || step === 4) && (
            <div className="text-center mt-3">
              <button
                onClick={step === 4 ? handleSubmit : goNext}
                className="text-xs text-stone-400 hover:text-stone-600 dark:hover:text-stone-300 underline"
              >
                Bỏ qua bước này
              </button>
            </div>
          )}
        </div>
      </div>
    </main>
  )
}
```

- [ ] **Step 3.3: Verify TypeScript**

```bash
pnpm tsc --noEmit 2>&1 | head -10
```
Expected: 0 errors.

- [ ] **Step 3.4: Commit**

```bash
git add apps/web/app/families/new/
git commit -m "feat(families): add 4-step onboarding wizard with localStorage draft"
```

---

## Task 4: Real Family Dashboard

**Files:**
- Modify: `apps/web/app/f/[slug]/dashboard/page.tsx`

- [ ] **Step 4.1: Replace scaffold with family hub**

```typescript
// apps/web/app/f/[slug]/dashboard/page.tsx
import { getFamilyBySlug, getFamilyMembership, getUserFamilies } from '@/utils/familyAuth'
import { getUser } from '@/utils/supabase/queries'
import { createServiceRoleClient } from '@/utils/supabase/api'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import {
  Users, GitMerge, CalendarDays, Map, Settings,
  ArrowRight, Crown, Shield, Pencil, UserCheck
} from 'lucide-react'

const ROLE_LABELS: Record<string, string> = {
  owner: 'Chủ sở hữu',
  admin: 'Quản trị viên',
  editor: 'Biên tập viên',
  member: 'Thành viên',
}

const ROLE_ICONS: Record<string, React.ElementType> = {
  owner: Crown,
  admin: Shield,
  editor: Pencil,
  member: UserCheck,
}

interface Props {
  params: Promise<{ slug: string }>
}

export default async function FamilyDashboardPage({ params }: Props) {
  const { slug } = await params
  const user = await getUser()
  if (!user) redirect('/login')

  const family = await getFamilyBySlug(slug)
  if (!family) redirect('/families')

  const membership = await getFamilyMembership(user.id, family.id)
  if (!membership) redirect('/families')

  // Get member count for this family
  const db = createServiceRoleClient()
  const { count: memberCount } = await db
    .from('family_members')
    .select('*', { count: 'exact', head: true })
    .eq('family_id', family.id)

  const RoleIcon = ROLE_ICONS[membership.role] ?? UserCheck

  const navItems = [
    { href: '/dashboard/members', icon: Users, label: 'Thành viên', desc: 'Quản lý nhân vật trong gia phả' },
    { href: '/dashboard/lineage', icon: GitMerge, label: 'Cây gia phả', desc: 'Xem cây phả hệ đa thế hệ' },
    { href: '/dashboard/events', icon: CalendarDays, label: 'Sự kiện', desc: 'Sinh nhật, ngày giỗ, lễ kỷ niệm' },
    { href: '/dashboard/map', icon: Map, label: 'Bản đồ mộ phần', desc: 'Vị trí GPS các ngôi mộ' },
    { href: '/dashboard/settings', icon: Settings, label: 'Cài đặt', desc: 'Bot, thông báo, quyền truy cập' },
  ]

  return (
    <main className="min-h-screen bg-stone-50 dark:bg-stone-900 p-6 sm:p-8">
      <div className="max-w-4xl mx-auto">
        {/* Family header */}
        <div className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 p-6 mb-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-serif font-bold text-stone-800 dark:text-stone-100">
                {family.name}
              </h1>
              {family.description && (
                <p className="text-stone-500 dark:text-stone-400 mt-1 text-sm">{family.description}</p>
              )}
              <div className="flex items-center gap-3 mt-3">
                <span className="flex items-center gap-1.5 text-xs text-stone-500 bg-stone-100 dark:bg-stone-700 px-2.5 py-1 rounded-full">
                  <RoleIcon size={11} />
                  {ROLE_LABELS[membership.role]}
                </span>
                <span className="flex items-center gap-1 text-xs text-stone-400">
                  <Users size={11} />
                  {memberCount ?? 0} thành viên
                </span>
              </div>
            </div>
            <Link
              href="/families"
              className="text-xs text-stone-400 hover:text-amber-600 transition-colors shrink-0"
            >
              ← Danh sách gia phả
            </Link>
          </div>
        </div>

        {/* Navigation grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {navItems.map(item => (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-start gap-3 bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 p-4 hover:border-amber-400 hover:shadow-md transition-all group"
            >
              <div className="p-2 bg-amber-50 dark:bg-amber-900/20 rounded-lg group-hover:bg-amber-100 dark:group-hover:bg-amber-900/40 transition-colors">
                <item.icon size={18} className="text-amber-600 dark:text-amber-400" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-medium text-stone-800 dark:text-stone-100 text-sm flex items-center gap-1">
                  {item.label}
                  <ArrowRight size={12} className="opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
                <div className="text-xs text-stone-500 mt-0.5 line-clamp-2">{item.desc}</div>
              </div>
            </Link>
          ))}

          {/* Archive/Delete — owner only */}
          {membership.role === 'owner' && (
            <Link
              href={`/f/${slug}/settings/delete`}
              className="flex items-start gap-3 bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 p-4 hover:border-red-300 hover:shadow-md transition-all group"
            >
              <div className="p-2 bg-red-50 dark:bg-red-900/20 rounded-lg">
                <Settings size={18} className="text-red-400" />
              </div>
              <div>
                <div className="font-medium text-stone-700 dark:text-stone-300 text-sm">Quản lý gia phả</div>
                <div className="text-xs text-stone-400 mt-0.5">Archive, xóa, chuyển quyền sở hữu</div>
              </div>
            </Link>
          )}
        </div>
      </div>
    </main>
  )
}
```

- [ ] **Step 4.2: Verify TypeScript**

```bash
pnpm tsc --noEmit 2>&1 | head -10
```
Expected: 0 errors.

- [ ] **Step 4.3: Commit**

```bash
git add apps/web/app/f/\[slug\]/dashboard/page.tsx
git commit -m "feat(routing): replace dashboard scaffold with real family hub"
```

---

## Task 5: Archive/Delete Server Actions (TDD) + UI

**Files:**
- Create: `apps/web/app/f/[slug]/settings/delete/actions.ts`
- Create: `apps/web/app/f/[slug]/settings/delete/page.tsx`

- [ ] **Step 5.1: Create server actions**

```typescript
// apps/web/app/f/[slug]/settings/delete/actions.ts
'use server'

import { getUser } from '@/utils/supabase/queries'
import { getFamilyBySlug, getFamilyMembership } from '@/utils/familyAuth'
import { createServiceRoleClient } from '@/utils/supabase/api'
import { revalidatePath } from 'next/cache'

async function assertOwner(slug: string) {
  const user = await getUser()
  if (!user) return { error: 'Chưa đăng nhập' as const, user: null, family: null }

  const family = await getFamilyBySlug(slug)
  if (!family) return { error: 'Không tìm thấy gia phả' as const, user: null, family: null }

  const membership = await getFamilyMembership(user.id, family.id)
  if (!membership || membership.role !== 'owner') {
    return { error: 'Chỉ chủ sở hữu mới có quyền thực hiện thao tác này' as const, user: null, family: null }
  }

  return { error: null, user, family }
}

export async function archiveFamily(slug: string): Promise<{ error?: string }> {
  const { error, family } = await assertOwner(slug)
  if (error) return { error }

  const db = createServiceRoleClient()

  // Block if other active members exist
  const { count } = await db
    .from('family_members')
    .select('*', { count: 'exact', head: true })
    .eq('family_id', family!.id)
    .neq('user_id', (await getUser())!.id)

  if ((count ?? 0) > 0) {
    return { error: 'Vui lòng xóa tất cả thành viên khác trước khi archive gia phả' }
  }

  const { error: dbError } = await db
    .from('families')
    .update({ status: 'archived', archived_at: new Date().toISOString() })
    .eq('id', family!.id)

  if (dbError) return { error: dbError.message }

  revalidatePath('/families')
  revalidatePath(`/f/${slug}/dashboard`)
  return {}
}

export async function requestDeleteFamily(
  slug: string,
  confirmName: string
): Promise<{ error?: string }> {
  const family = await getFamilyBySlug(slug)
  if (!family) return { error: 'Không tìm thấy gia phả' }

  // Require family status to be 'archived' first
  if (family.status !== 'archived') {
    return { error: 'Vui lòng archive gia phả trước khi yêu cầu xóa' }
  }

  // Confirm name matches
  if (confirmName.trim() !== family.name.trim()) {
    return { error: 'Tên gia phả không khớp, vui lòng nhập lại chính xác' }
  }

  const { error: authError, user } = await assertOwner(slug)
  if (authError) return { error: authError }

  const db = createServiceRoleClient()
  const { error: dbError } = await db
    .from('families')
    .update({ status: 'deleted', deleted_at: new Date().toISOString() })
    .eq('id', family.id)

  if (dbError) return { error: dbError.message }

  revalidatePath('/families')
  return {}
}

export async function restoreFamily(slug: string): Promise<{ error?: string }> {
  const { error, family } = await assertOwner(slug)
  if (error) return { error }

  const db = createServiceRoleClient()
  const { error: dbError } = await db
    .from('families')
    .update({ status: 'active', archived_at: null })
    .eq('id', family!.id)

  if (dbError) return { error: dbError.message }

  revalidatePath('/families')
  revalidatePath(`/f/${slug}/dashboard`)
  return {}
}
```

- [ ] **Step 5.2: Create the delete/archive UI page**

```typescript
// apps/web/app/f/[slug]/settings/delete/page.tsx
'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { archiveFamily, requestDeleteFamily, restoreFamily } from './actions'
import { AlertTriangle, Download, Archive, Trash2, RotateCcw } from 'lucide-react'

interface Props {
  params: Promise<{ slug: string }>
}

// This page needs to be a client component for the confirm-name input interaction.
// It receives the slug via searchParams since params can't be used in 'use client' easily.
// Solution: make a server wrapper that passes slug as a prop.
export default function DeletePage({ params }: Props) {
  return <DeletePageInner paramsPromise={params} />
}
```

Wait — `params` is a `Promise` and this is a client component. The correct pattern is a server wrapper. Replace with:

```typescript
// apps/web/app/f/[slug]/settings/delete/page.tsx
import DeletePageClient from './DeletePageClient'

interface Props {
  params: Promise<{ slug: string }>
}

export default async function DeletePage({ params }: Props) {
  const { slug } = await params
  return <DeletePageClient slug={slug} />
}
```

Then create `apps/web/app/f/[slug]/settings/delete/DeletePageClient.tsx`:

```typescript
// apps/web/app/f/[slug]/settings/delete/DeletePageClient.tsx
'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { archiveFamily, requestDeleteFamily, restoreFamily } from './actions'
import { AlertTriangle, Archive, Trash2, RotateCcw, FileDown } from 'lucide-react'
import Link from 'next/link'

export default function DeletePageClient({ slug }: { slug: string }) {
  const router = useRouter()
  const [confirmName, setConfirmName] = useState('')
  const [loading, setLoading] = useState<string | null>(null)
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null)

  async function handleArchive() {
    setLoading('archive')
    setMessage(null)
    const result = await archiveFamily(slug)
    setLoading(null)
    if (result.error) {
      setMessage({ type: 'error', text: result.error })
    } else {
      setMessage({ type: 'success', text: 'Gia phả đã được archive. Bạn có thể khôi phục bất cứ lúc nào.' })
    }
  }

  async function handleRestore() {
    setLoading('restore')
    setMessage(null)
    const result = await restoreFamily(slug)
    setLoading(null)
    if (result.error) {
      setMessage({ type: 'error', text: result.error })
    } else {
      router.push(`/f/${slug}/dashboard`)
    }
  }

  async function handleDelete() {
    setLoading('delete')
    setMessage(null)
    const result = await requestDeleteFamily(slug, confirmName)
    setLoading(null)
    if (result.error) {
      setMessage({ type: 'error', text: result.error })
    } else {
      router.push('/families')
    }
  }

  return (
    <main className="min-h-screen bg-stone-50 dark:bg-stone-900 p-6 sm:p-8">
      <div className="max-w-xl mx-auto">
        <div className="mb-6">
          <Link href={`/f/${slug}/dashboard`} className="text-sm text-stone-400 hover:text-amber-600 transition-colors">
            ← Quay lại dashboard
          </Link>
          <h1 className="text-2xl font-bold text-stone-800 dark:text-stone-100 mt-3">Quản lý gia phả</h1>
          <p className="text-stone-500 text-sm mt-1">Chỉ chủ sở hữu mới thấy trang này.</p>
        </div>

        {message && (
          <div className={`mb-4 px-4 py-3 rounded-lg text-sm ${
            message.type === 'error'
              ? 'bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-400'
              : 'bg-green-50 text-green-700 dark:bg-green-900/20 dark:text-green-400'
          }`}>
            {message.text}
          </div>
        )}

        {/* Export first */}
        <section className="bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 p-5 mb-4">
          <h2 className="font-semibold text-stone-800 dark:text-stone-100 flex items-center gap-2 mb-2">
            <FileDown size={16} className="text-stone-400" /> Xuất dữ liệu
          </h2>
          <p className="text-sm text-stone-500 mb-3">
            Tải xuống toàn bộ dữ liệu gia phả dưới định dạng GEDCOM trước khi thực hiện bất kỳ thao tác nào.
          </p>
          <Link
            href="/dashboard/data"
            className="inline-flex items-center gap-2 px-4 py-2 bg-stone-100 dark:bg-stone-700 hover:bg-stone-200 dark:hover:bg-stone-600 text-stone-700 dark:text-stone-200 text-sm rounded-lg transition-colors"
          >
            <FileDown size={14} /> Xuất GEDCOM
          </Link>
        </section>

        {/* Archive */}
        <section className="bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 p-5 mb-4">
          <h2 className="font-semibold text-stone-800 dark:text-stone-100 flex items-center gap-2 mb-2">
            <Archive size={16} className="text-amber-500" /> Archive gia phả
          </h2>
          <p className="text-sm text-stone-500 mb-4">
            Ẩn gia phả khỏi danh sách. Dữ liệu được giữ nguyên và có thể khôi phục bất cứ lúc nào.
            Chỉ thực hiện được khi không còn thành viên nào khác ngoài bạn.
          </p>
          <div className="flex gap-3">
            <button
              onClick={handleArchive}
              disabled={!!loading}
              className="px-4 py-2 bg-amber-100 hover:bg-amber-200 dark:bg-amber-900/30 dark:hover:bg-amber-900/50 text-amber-700 dark:text-amber-400 text-sm font-medium rounded-lg transition-colors disabled:opacity-50"
            >
              {loading === 'archive' ? 'Đang xử lý…' : 'Archive gia phả'}
            </button>
            <button
              onClick={handleRestore}
              disabled={!!loading}
              className="flex items-center gap-1.5 px-4 py-2 text-stone-500 hover:text-stone-700 text-sm transition-colors disabled:opacity-50"
            >
              <RotateCcw size={14} /> Khôi phục
            </button>
          </div>
        </section>

        {/* Permanent delete */}
        <section className="bg-white dark:bg-stone-800 rounded-xl border border-red-200 dark:border-red-900/50 p-5">
          <h2 className="font-semibold text-red-600 dark:text-red-400 flex items-center gap-2 mb-2">
            <AlertTriangle size={16} /> Xóa vĩnh viễn
          </h2>
          <p className="text-sm text-stone-500 mb-4">
            Gia phả phải được archive trước. Sau khi xóa, dữ liệu sẽ bị xóa hoàn toàn sau 30 ngày.
            Thao tác này <strong>không thể hoàn tác</strong> sau 30 ngày.
          </p>
          <p className="text-sm text-stone-600 dark:text-stone-300 mb-2">
            Nhập tên gia phả để xác nhận:
          </p>
          <input
            type="text"
            value={confirmName}
            onChange={e => setConfirmName(e.target.value)}
            placeholder="Nhập tên gia phả chính xác…"
            className="w-full px-3 py-2 border border-red-200 dark:border-red-900/50 rounded-lg bg-white dark:bg-stone-700 text-stone-800 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-red-400 mb-3 text-sm"
          />
          <button
            onClick={handleDelete}
            disabled={!!loading || !confirmName}
            className="flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-colors"
          >
            <Trash2 size={14} />
            {loading === 'delete' ? 'Đang xử lý…' : 'Xóa gia phả'}
          </button>
        </section>
      </div>
    </main>
  )
}
```

- [ ] **Step 5.3: Verify TypeScript**

```bash
pnpm tsc --noEmit 2>&1 | head -10
```
Expected: 0 errors.

- [ ] **Step 5.4: Commit**

```bash
git add apps/web/app/f/\[slug\]/settings/
git commit -m "feat(families): add archive/delete server actions and UI"
```

---

## Task 6: Backward Compat Redirect

**Files:**
- Modify: `apps/web/app/dashboard/page.tsx`

- [ ] **Step 6.1: Add redirect at the top of DashboardLaunchpad**

Read `apps/web/app/dashboard/page.tsx`. Find the top of the `DashboardLaunchpad` export function. Add a redirect to `/families` so existing users are guided to the new hub. Add it BEFORE any data fetching:

```typescript
// Add at the TOP of DashboardLaunchpad, before isAdmin and supabase lines:
import { getUser } from '@/utils/supabase/queries'
import { getUserFamilies } from '@/utils/familyAuth'
import { redirect } from 'next/navigation'
```

And inside `DashboardLaunchpad`:

```typescript
export default async function DashboardLaunchpad() {
  // Multi-family: redirect to /families hub if user has families
  const user = await getUser()
  if (user) {
    const families = await getUserFamilies(user.id)
    if (families.length > 0) {
      redirect(`/f/${families[0].slug}/dashboard`)
    }
  }

  // ... existing code continues unchanged below
```

**Important:** Only ADD these lines at the very top — do NOT remove or modify any existing code below.

- [ ] **Step 6.2: Verify TypeScript**

```bash
pnpm tsc --noEmit 2>&1 | head -10
```
Expected: 0 errors.

- [ ] **Step 6.3: Run tests**

```bash
pnpm test 2>&1 | tail -10
```
Expected: All tests pass (including 9 new wizardHelpers tests).

- [ ] **Step 6.4: Commit**

```bash
git add apps/web/app/dashboard/page.tsx
git commit -m "feat(routing): redirect /dashboard to /f/[slug]/dashboard for multi-family users"
```

---

## Task 7: Final Verification

- [ ] **Step 7.1: Full test suite**

```bash
pnpm test 2>&1 | tail -15
```
Expected: All suites pass, count includes `wizardHelpers.test.ts`.

- [ ] **Step 7.2: TypeScript strict**

```bash
pnpm tsc --noEmit 2>&1 | head -10
```
Expected: 0 errors.

- [ ] **Step 7.3: Lint new source files**

```bash
npx eslint \
  apps/web/app/families/page.tsx \
  apps/web/app/families/new/page.tsx \
  apps/web/app/families/new/WizardClient.tsx \
  apps/web/app/families/new/actions.ts \
  apps/web/app/families/new/wizardHelpers.ts \
  apps/web/app/f/\[slug\]/dashboard/page.tsx \
  apps/web/app/f/\[slug\]/settings/delete/page.tsx \
  apps/web/app/f/\[slug\]/settings/delete/DeletePageClient.tsx \
  apps/web/app/f/\[slug\]/settings/delete/actions.ts \
  --max-warnings=0 2>&1
```
Expected: No output (0 errors, 0 warnings).

- [ ] **Step 7.4: Verify new files exist**

```bash
ls apps/web/app/families/page.tsx \
   apps/web/app/families/new/WizardClient.tsx \
   apps/web/app/families/new/actions.ts \
   apps/web/app/families/new/wizardHelpers.ts \
   apps/web/app/f/\[slug\]/settings/delete/page.tsx \
   apps/web/app/f/\[slug\]/settings/delete/DeletePageClient.tsx \
   apps/web/app/f/\[slug\]/settings/delete/actions.ts \
   __tests__/utils/wizardHelpers.test.ts
```
Expected: All 8 files listed without error.

- [ ] **Step 7.5: Git log**

```bash
git log --oneline 2613412..HEAD
```
Expected: 6+ commits from this plan.

---

## What's Next

**Plan 3** (`2026-03-30-multi-family-plan3-community-admin.md`) builds:
- `/families/community` — Community Discovery + Clone/Join flow
- `/admin/system-settings` — Plan limits + template family management
- `app/api/cron/purge-families` — 30-day hard delete cron job
