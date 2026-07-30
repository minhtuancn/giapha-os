'use client'

import { useState, useEffect } from 'react'
import type { Province, Ward } from '@/types'
import { useTranslations } from 'next-intl'
import { customFetch } from "@/utils/api/fetch";

export interface LocationPickerProps {
  label?: string
  provinceId: number | null
  wardId: number | null
  onChange: (value: { provinceId: number | null; wardId: number | null }) => void
  disabled?: boolean
  className?: string
}

export default function LocationPicker({
  label,
  provinceId,
  wardId,
  onChange,
  disabled = false,
  className = '',
}: LocationPickerProps) {
  const t = useTranslations('locationPicker')
  const [provinces, setProvinces] = useState<Province[]>([])
  const [wards, setWards] = useState<Ward[]>([])
  const [wardFetchId, setWardFetchId] = useState<number | null>(provinceId)
  const [loadingProvince, setLoadingProvince] = useState(true)
  const [loadingWard, setLoadingWard] = useState(false)

  useEffect(() => {
    setWardFetchId(provinceId)
  }, [provinceId])

  useEffect(() => {
    customFetch('/api/v1/provinces')
      .then(res => res.json())
      .then(data => {
        setProvinces(data)
        setLoadingProvince(false)
      })
      .catch(() => setLoadingProvince(false))
  }, [])

  useEffect(() => {
    if (!wardFetchId) {
      setWards([])
      return
    }
    setLoadingWard(true)
    customFetch(`/api/v1/wards?province_id=${wardFetchId}`)
      .then(res => res.json())
      .then(data => {
        setWards(data)
        setLoadingWard(false)
      })
      .catch(() => setLoadingWard(false))
  }, [wardFetchId])

  const handleProvinceChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value
    const newProvinceId = val ? Number(val) : null
    setWardFetchId(newProvinceId)
    onChange({ provinceId: newProvinceId, wardId: null })
  }

  const handleWardChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value
    onChange({ provinceId, wardId: val ? Number(val) : null })
  }

  return (
    <fieldset className={className}>
      {label && <legend>{label}</legend>}
      <select
        aria-label={t('provinceAria')}
        value={provinceId ?? ''}
        onChange={handleProvinceChange}
        disabled={disabled || loadingProvince}
      >
        <option value="">{t('selectProvince')}</option>
        {provinces.map(p => (
          <option key={p.id} value={p.id}>{p.name}</option>
        ))}
      </select>
      <select
        aria-label={t('wardAria')}
        value={wardId ?? ''}
        onChange={handleWardChange}
        disabled={disabled || loadingWard || !provinceId}
      >
        <option value="">{t('selectWard')}</option>
        {wards.map(w => (
          <option key={w.id} value={w.id}>
            {t(`wardType.${w.type}`) + ' — ' + w.name}
          </option>
        ))}
      </select>
      {wards.map(w => (
        <span key={w.id} className="sr-only">{w.name}</span>
      ))}
    </fieldset>
  )
}