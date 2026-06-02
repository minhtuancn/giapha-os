'use client'

import { useState, useEffect, useCallback } from 'react'

interface ApiKey {
  id: string
  family_id: string
  name: string
  key_prefix: string
  permissions: string[]
  quota_limit: number
  quota_used: number
  quota_period: string
  is_active: boolean
  expires_at: string | null
  last_used_at: string | null
  created_at: string
}

export default function AdminApiKeysPage() {
  const [keys, setKeys] = useState<ApiKey[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreate, setShowCreate] = useState(false)
  const [newKey, setNewKey] = useState<{ plainKey: string; family_id: string; name: string; quota_limit: number } | null>(null)

  const loadKeys = useCallback(async () => {
    const res = await fetch('/api/v1/admin/api-keys')
    const json = await res.json()
    return json.data || []
  }, [])

  useEffect(() => {
    let cancelled = false
    loadKeys().then(data => { if (!cancelled) { setKeys(data); setLoading(false) } })
    return () => { cancelled = true }
  }, [loadKeys])

  const createKey = async (form: FormData) => {
    const res = await fetch('/api/v1/admin/api-keys', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        family_id: form.get('family_id'),
        name: form.get('name'),
        quota_limit: parseInt(form.get('quota_limit') as string) || 1000,
      }),
    })
    const json = await res.json()
    if (json.plainKey) {
      setNewKey({ plainKey: json.plainKey, family_id: form.get('family_id') as string, name: form.get('name') as string, quota_limit: parseInt(form.get('quota_limit') as string) || 1000 })
      setShowCreate(false)
      loadKeys()
    }
  }

  const toggleKey = async (id: string, active: boolean) => {
    await fetch(`/api/v1/admin/api-keys/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_active: active }),
    })
    loadKeys()
  }

  if (loading) return <div className="p-6">Đang tải...</div>

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Quản lý API Keys</h1>
        <button onClick={() => setShowCreate(!showCreate)}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm">
          + Tạo key mới
        </button>
      </div>

      {showCreate && (
        <form onSubmit={e => { e.preventDefault(); createKey(new FormData(e.target as HTMLFormElement)) }}
          className="bg-white rounded-xl border p-4 space-y-3">
          <input name="family_id" placeholder="Family ID" required className="w-full border rounded px-3 py-2 text-sm" />
          <input name="name" placeholder="Tên key" className="w-full border rounded px-3 py-2 text-sm" />
          <input name="quota_limit" type="number" defaultValue={1000} className="w-full border rounded px-3 py-2 text-sm" />
          <button type="submit" className="px-4 py-2 bg-green-600 text-white rounded-lg text-sm">Tạo</button>
        </form>
      )}

      {newKey && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 space-y-2">
          <p className="font-bold text-yellow-800">🎉 Key mới được tạo! Sao chép ngay (chỉ hiện 1 lần):</p>
          <div className="bg-white rounded p-3 font-mono text-sm select-all">{newKey.plainKey}</div>
          <p className="text-xs text-yellow-600">Lưu key này ở nơi an toàn. Không thể xem lại sau khi đóng.</p>
          <button onClick={() => setNewKey(null)} className="text-sm text-blue-600">Đã sao chép</button>
        </div>
      )}

      <div className="bg-white rounded-xl border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="p-3 text-left">Tên</th>
              <th className="p-3 text-left">Family</th>
              <th className="p-3 text-left">Key</th>
              <th className="p-3 text-right">Quota</th>
              <th className="p-3 text-center">Trạng thái</th>
              <th className="p-3 text-center">Hành động</th>
            </tr>
          </thead>
          <tbody>
            {keys.map(k => (
              <tr key={k.id} className="border-t">
                <td className="p-3">{k.name || '—'}</td>
                <td className="p-3 font-mono text-xs">{k.family_id.slice(0, 8)}...</td>
                <td className="p-3 font-mono text-xs">{k.key_prefix}...</td>
                <td className="p-3 text-right">{k.quota_used}/{k.quota_limit}</td>
                <td className="p-3 text-center">
                  <span className={`px-2 py-0.5 rounded text-xs ${k.is_active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                    {k.is_active ? 'Hoạt động' : 'Tắt'}
                  </span>
                </td>
                <td className="p-3 text-center">
                  <button onClick={() => toggleKey(k.id, !k.is_active)}
                    className={`text-xs px-2 py-1 rounded ${k.is_active ? 'bg-red-100 text-red-600' : 'bg-green-100 text-green-600'}`}>
                    {k.is_active ? 'Tắt' : 'Bật'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
