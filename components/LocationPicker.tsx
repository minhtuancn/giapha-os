'use client'

import { useState, useEffect } from 'react'
import type { Province, Commune } from '@/types'

export interface LocationPickerProps {
  label?:     string
  provinceId: number | null
  communeId:  number | null
  onChange:   (value: { provinceId: number | null; communeId: number | null }) => void
  disabled?:  boolean
  className?: string
}

const COMMUNE_TYPE_LABELS: Record<string, string> = {
  phuong:   'Phường',
  xa:       'Xã',
  'thi-tran': 'Thị trấn',
}

export default function LocationPicker({
  label,
  provinceId,
  communeId,
  onChange,
  disabled = false,
  className = '',
}: LocationPickerProps) {
  const [provinces, setProvinces] = useState<Province[]>([])
  const [communes, setCommunes] = useState<Commune[]>([])
  const [communeFetchId, setCommuneFetchId] = useState<number | null>(provinceId)
  const [loadingProvince, setLoadingProvince] = useState(true)
  const [loadingCommune, setLoadingCommune] = useState(false)

  useEffect(() => {
    setCommuneFetchId(provinceId)
  }, [provinceId])

  useEffect(() => {
    fetch('/api/v1/provinces')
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
    fetch(`/api/v1/communes?province_id=${communeFetchId}`)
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
    <div className={className}>
      {label && <div>{label}</div>}
      <select
        aria-label="Tỉnh/Thành phố"
        value={provinceId ?? ''}
        onChange={handleProvinceChange}
        disabled={disabled || loadingProvince}
      >
        <option value="">Chọn tỉnh/thành phố</option>
        {provinces.map(p => (
          <option key={p.id} value={p.id}>{p.name}</option>
        ))}
      </select>
      <select
        aria-label="Xã/Phường"
        value={communeId ?? ''}
        onChange={handleCommuneChange}
        disabled={disabled || loadingCommune || !provinceId}
      >
        <option value="">Chọn xã/phường</option>
        {communes.map(c => (
          <option key={c.id} value={c.id}>
            {(COMMUNE_TYPE_LABELS[c.type] ?? c.type) + ' — ' + c.name}
          </option>
        ))}
      </select>
      {communes.map(c => (
        <span key={c.id} className="sr-only">{c.name}</span>
      ))}
    </div>
  )
}
