'use client'

import { useState } from 'react'

export default function NguHanhPanel() {
  const [nam1, setNam1] = useState(1990)
  const [nam2, setNam2] = useState(1995)
  const [result, setResult] = useState<any>(null)

  const traCuu = async () => {
    const r = await fetch(`/api/v1/calendar/ngu-hanh?nam1=${nam1}&nam2=${nam2}`).then(r => r.json())
    setResult(r)
  }

  return (
    <div className="space-y-3">
      <div className="flex gap-4 items-end">
        <div>
          <label className="text-xs font-medium block">Năm sinh 1</label>
          <input type="number" value={nam1} onChange={e => setNam1(Number(e.target.value))} className="border rounded px-2 py-1 text-sm w-24" />
        </div>
        <div>
          <label className="text-xs font-medium block">Năm sinh 2</label>
          <input type="number" value={nam2} onChange={e => setNam2(Number(e.target.value))} className="border rounded px-2 py-1 text-sm w-24" />
        </div>
        <button onClick={traCuu} className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-sm">Tra cứu</button>
      </div>
      {result && (
        <div className="bg-gray-50 rounded-lg p-3 text-sm space-y-2">
          <p><strong>Mệnh 1:</strong> {result.nam1?.nam} — {result.nam1?.tenMenh} ({result.nam1?.menh})</p>
          <p><strong>Mệnh 2:</strong> {result.nam2?.nam} — {result.nam2?.tenMenh} ({result.nam2?.menh})</p>
          <p className={`font-bold ${result.ketQua === 'Tương sinh' ? 'text-green-700' : result.ketQua === 'Tương khắc' ? 'text-red-700' : 'text-gray-700'}`}>
            {result.ketQua}: {result.moTa}
          </p>
          <div className="text-xs text-gray-500">
            <p><strong>Màu hợp mệnh {result.nam1?.nam}:</strong> {result.nam1?.colors?.join(', ')}</p>
            <p><strong>Hướng hợp:</strong> {result.nam1?.directions?.join(', ')}</p>
          </div>
        </div>
      )}
    </div>
  )
}
