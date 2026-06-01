'use client'

import { useState } from 'react'
import { Save, Eye, EyeOff, Users } from 'lucide-react'
import { PRIVACY_FIELDS, PRIVACY_FIELD_LABELS } from '@/types'
import type { PrivacyField } from '@/types'
import { saveFieldPrivacy } from './actions'

interface Props {
  defaultSettings: Record<PrivacyField, string>
  currentSettings: Record<string, string>
}

const LEVEL_ICONS: Record<string, typeof Eye> = {
  public: Eye,
  members: Users,
  admin: EyeOff,
}

const LEVEL_LABELS: Record<string, string> = {
  public: 'Công khai',
  members: 'Thành viên',
  admin: 'Chỉ admin',
}

const LEVEL_COLORS: Record<string, string> = {
  public: 'text-green-700 bg-green-50 border-green-200',
  members: 'text-amber-700 bg-amber-50 border-amber-200',
  admin: 'text-red-700 bg-red-50 border-red-200',
}

export default function PrivacySettingsClient({ defaultSettings, currentSettings }: Props) {
  const [settings, setSettings] = useState<Record<string, string>>(() => {
    const merged: Record<string, string> = {}
    for (const field of PRIVACY_FIELDS) {
      merged[field] = currentSettings[field] ?? defaultSettings[field]
    }
    return merged
  })
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  function handleChange(field: string, value: string) {
    setSettings((prev) => ({ ...prev, [field]: value }))
  }

  async function handleSave() {
    setSaving(true)
    setMessage(null)
    const result = await saveFieldPrivacy(settings)
    if (result.error) {
      setMessage({ type: 'error', text: 'Lỗi khi lưu cài đặt' })
    } else {
      setMessage({ type: 'success', text: 'Đã lưu cài đặt quyền riêng tư' })
    }
    setSaving(false)
  }

  return (
    <div className="space-y-6">
      {message && (
        <div
          className={`rounded-lg px-4 py-3 text-sm font-medium ${
            message.type === 'success' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="rounded-xl border border-stone-200 bg-white shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-stone-50 border-b border-stone-200">
            <tr>
              <th className="text-left px-4 py-3 font-medium text-stone-600">Trường dữ liệu</th>
              <th className="text-left px-4 py-3 font-medium text-stone-600">Mức hiển thị</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {PRIVACY_FIELDS.map((field) => {
              const level = settings[field]
              const Icon = LEVEL_ICONS[level] ?? Eye
              return (
                <tr key={field} className="hover:bg-stone-50">
                  <td className="px-4 py-3">
                    <span className="text-stone-800">{PRIVACY_FIELD_LABELS[field]}</span>
                    <span className="text-xs text-stone-400 ml-2 font-mono">({field})</span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      {(['public', 'members', 'admin'] as const).map((opt) => {
                        const IconBtn = LEVEL_ICONS[opt]
                        const isActive = level === opt
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => handleChange(field, opt)}
                            className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                              isActive
                                ? LEVEL_COLORS[opt]
                                : 'text-stone-500 border-stone-200 hover:bg-stone-50'
                            }`}
                          >
                            <IconBtn className="size-3.5" />
                            {LEVEL_LABELS[opt]}
                          </button>
                        )
                      })}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors"
        >
          <Save className="size-4" />
          {saving ? 'Đang lưu...' : 'Lưu cài đặt'}
        </button>
      </div>
    </div>
  )
}
