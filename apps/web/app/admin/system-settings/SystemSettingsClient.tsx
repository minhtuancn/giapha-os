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
