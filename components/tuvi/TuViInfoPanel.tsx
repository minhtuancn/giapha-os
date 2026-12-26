'use client'

import type { ThongTinCaNhan } from '@/lib/tuvi'
import { useTranslations } from 'next-intl'

export default function TuViInfoPanel({ info }: { info: ThongTinCaNhan }) {
  const t = useTranslations('tuVi')
  return (
    <div className="col-span-2 bg-stone-50 rounded-lg border p-3 text-sm space-y-1 dark:bg-stone-800 dark:border-stone-700">
      <div className="font-bold text-lg mb-2">{info.hoTen}</div>
      <div className="grid grid-cols-2 gap-1">
        <div><span className="text-stone-500 dark:text-stone-400">{t('solarBirth')}</span> {info.ngaySinhDuong} ({t('solarAbbreviation')})</div>
        <div><span className="text-stone-500 dark:text-stone-400">{t('lunarBirth')}</span> {info.ngaySinhAm}</div>
        <div><span className="text-stone-500 dark:text-stone-400">{t('birthHour')}</span> {info.gioSinh} ({info.amDuongMenh})</div>
        <div><span className="text-stone-500 dark:text-stone-400">{t('element')}</span> {info.menhCuc}</div>
        <div><span className="text-stone-500 dark:text-stone-400">{t('rulingElement')}</span> {info.menhChu}</div>
        <div><span className="text-stone-500 dark:text-stone-400">{t('rulingBody')}</span> {info.thanChu}</div>
        <div className="col-span-2"><span className="text-stone-500 dark:text-stone-400">{t('natalElement')}</span> {info.banMenh} | {info.sinhKhac}</div>
      </div>
    </div>
  )
}
