'use client'

import type { Cung } from '@/lib/tuvi'
import { useTranslations } from 'next-intl'

const NGU_HANH_COLORS: Record<string, string> = {
  Kim: '#F5F5F5', Mộc: '#E8F5E9', Thủy: '#E3F2FD',
  Hỏa: '#FFF3E0', Thổ: '#FFF8E1',
}

const TRANG_THAI_COLORS: Record<string, string> = {
  V: '#2E7D32', M: '#C62828', Đ: '#E65100',
  B: '#212121', H: '#9E9E9E',
}

export default function TuViPalaceCard({ cung, isInfo }: { cung: Cung; isInfo?: boolean }) {
  const t = useTranslations('tuVi')
  if (isInfo) return null

  const chinhTinh = cung.sao.filter(s => s.id <= 14)
  const phuTinh = cung.sao.filter(s => s.id > 14 && s.id < 300)
  const tuHoa = cung.sao.filter(s => s.id >= 300)

  return (
    <div
      className="rounded-lg border p-2 text-xs"
      style={{ backgroundColor: NGU_HANH_COLORS[cung.nguHanh] || '#FFF' }}
    >
      <div className="flex items-center justify-between border-b border-gray-300 dark:border-gray-600 pb-1 mb-1">
        <span className="font-bold text-sm">{cung.chi}</span>
        <span className="font-semibold">{cung.ten}</span>
      </div>
      {cung.daiHan && <div className="text-[10px] text-gray-500 dark:text-stone-400">{t('majorLimitAbbreviation')} {cung.daiHan}</div>}
      {chinhTinh.map(s => (
        <div key={s.id} className="font-bold text-xs" style={{ color: TRANG_THAI_COLORS[s.trangThai] || '#000' }}>
          {s.ten}{s.trangThai ? ` (${s.trangThai})` : ''}
        </div>
      ))}
      {phuTinh.slice(0, 4).map(s => (
        <div key={s.id} className="text-[10px] text-gray-700 dark:text-stone-300">{s.ten}</div>
      ))}
      {tuHoa.map(s => (
        <div key={s.id} className="text-[10px] text-blue-600 font-medium dark:text-blue-400">{s.ten}</div>
      ))}
      <div className="mt-1 flex gap-1">
        {cung.coTuan && <span className="text-[9px] bg-gray-200 dark:bg-stone-700 px-1 rounded">{t('tuan')}</span>}
        {cung.coTriet && <span className="text-[9px] bg-gray-200 dark:bg-stone-700 px-1 rounded">{t('triet')}</span>}
        {cung.laThan && <span className="text-[9px] bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 px-1 rounded">{t('bodyPalace')}</span>}
      </div>
    </div>
  )
}
