'use client'

import { useState } from 'react'
import { timSon24 } from '@/lib/fengshui/laBan'

export default function HuongMoInfo({ initialDegree }: { initialDegree?: number }) {
  const [degree, setDegree] = useState(initialDegree || 0)

  const son = timSon24(degree)

  return (
    <div className="bg-gradient-to-r from-stone-50 to-amber-50 rounded-xl border border-stone-200 p-4 space-y-3">
      <h3 className="font-bold text-stone-800">Hướng mộ phần</h3>
      <div className="flex items-center gap-4">
        <label className="text-sm font-medium">Tọa hướng (°):</label>
        <input
          type="range" min={0} max={360} value={degree}
          onChange={e => setDegree(Number(e.target.value))}
          className="w-40"
        />
        <input
          type="number" value={degree}
          onChange={e => setDegree(Number(e.target.value) % 360)}
          className="border rounded px-2 py-1 text-sm w-20 text-center"
        />
      </div>
      <div className="grid grid-cols-3 gap-3 text-center">
        <div className="bg-white rounded-lg p-2 shadow-sm">
          <div className="text-[10px] text-gray-500">Hướng</div>
          <div className="font-bold text-stone-800">{son.huongChinh || '—'}</div>
        </div>
        <div className="bg-white rounded-lg p-2 shadow-sm">
          <div className="text-[10px] text-gray-500">24 Sơn</div>
          <div className="font-bold text-stone-800">{son.son || '—'}</div>
        </div>
        <div className="bg-white rounded-lg p-2 shadow-sm">
          <div className="text-[10px] text-gray-500">Bát Quái</div>
          <div className="font-bold text-stone-800">{son.batQuai || '—'}</div>
        </div>
      </div>
    </div>
  )
}
