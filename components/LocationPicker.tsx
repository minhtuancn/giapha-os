'use client'

import { useState, useEffect } from 'react'
import type { Province, Commune } from '@/types'
import { useTranslations } from 'next-intl'
import { customFetch } from "@/utils/api/fetch";

export interface LocationPickerProps {
  label?:     string
  provinceId: number | null
  communeId:  number | null
  onChange:   (value: { provinceId: number | null; communeId: number | null }) => void
  disabled?:  boolean
  className?: string
}

export default function LocationPicker({
  label,
  provinceId,
  communeId,
  onChange,
  disabled = false,
  className = '',
}: LocationPickerProps) {
  const t = useTranslations('locationPicker')
  const [provinces, setProvinces] = useState<Province[]>([])
  const [communes, setCommunes] = useState<Commune[]>([])
  const [communeFetchId, setCommuneFetchId] = useState<number | null>(provinceId)
  const [loadingProvince, setLoadingProvince] = useState(true)
  const [loadingCommune, setLoadingCommune] = useState(false)

  useEffect(() => {
    setCommuneFetchId(provinceId)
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
    if (!communeFetchId) {
      setCommunes([])
      return
    }
    setLoadingCommune(true)
    customFetch(`/api/v1/communes?province_id=${communeFetchId}`)
      .then(res => res.json())
      .then(data => {
        setCommunes(data)
        setLoadingCommune(false)
      })
      .catch(() => setLoadingCommune(false))
  }, [communeFetchId])

  const handleProvinceChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value
    const newProvinceId = val ? Number(val) : null
    setCommuneFetchId(newProvinceId)
    onChange({ provinceId: newProvinceId, communeId: null })
  }

  const handleCommuneChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value
    onChange({ provinceId, communeId: val ? Number(val) : null })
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
        aria-label={t('communeAria')}
        value={communeId ?? ''}
        onChange={handleCommuneChange}
        disabled={disabled || loadingCommune || !provinceId}
      >
        <option value="">{t('selectCommune')}</option>
        {communes.map(c => (
          <option key={c.id} value={c.id}>
            {t(`communeType.${c.type}`) + ' — ' + c.name}
          </option>
        ))}
      </select>
      {communes.map(c => (
        <span key={c.id} className="sr-only">{c.name}</span>
      ))}
    </fieldset>
  )
}
