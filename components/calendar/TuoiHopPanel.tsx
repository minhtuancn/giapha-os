'use client'

import { useState } from 'react'

const CHI_OPTIONS = [
  { id: 1, ten: 'Tý' }, { id: 2, ten: 'Sửu' }, { id: 3, ten: 'Dần' }, { id: 4, ten: 'Mão' },
  { id: 5, ten: 'Thìn' }, { id: 6, ten: 'Tỵ' }, { id: 7, ten: 'Ngọ' }, { id: 8, ten: 'Mùi' },
  { id: 9, ten: 'Thân' }, { id: 10, ten: 'Dậu' }, { id: 11, ten: 'Tuất' }, { id: 12, ten: 'Hợi' },
]

export default function TuoiHopPanel() {
  const [chi1, setChi1] = useState(1)
  const [chi2, setChi2] = useState(7)
  const [result, setResult] = useState<any>(null)

  const traCuu = async () => {
    const r = await fetch(`/api/v1/calendar/tuoi-hop?chi1=${chi1}&chi2=${chi2}`).then(r => r.json())
    setResult(r)
  }

  return (
    <div className="space-y-3">
      <div className="flex gap-4 items-end">
        <div>
          <label className="text-xs font-medium block">Tuổi 1</label>
          <select value={chi1} onChange={e => setChi1(Number(e.target.value))} className="border rounded px-2 py-1 text-sm">
            {CHI_OPTIONS.map(o => <option key={o.id} value={o.id}>{o.ten}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs font-medium block">Tuổi 2</label>
          <select value={chi2} onChange={e => setChi2(Number(e.target.value))} className="border rounded px-2 py-1 text-sm">
            {CHI_OPTIONS.map(o => <option key={o.id} value={o.id}>{o.ten}</option>)}
          </select>
        </div>
        <button onClick={traCuu} className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-sm">Tra cứu</button>
      </div>
      {result && (
        <div className="bg-gray-50 rounded-lg p-3 text-sm space-y-1">
          {result.quanHe?.map((r: any, i: number) => (
            <p key={i}><strong>{r.loai}:</strong> {r.moTa}</p>
          ))}
        </div>
      )}
    </div>
  )
}
