'use client'

import { useState, useEffect } from 'react'
import { useTranslations } from 'next-intl'
import GalleryLightbox from './GalleryLightbox'
import { customFetch } from "@/utils/api/fetch";

interface GalleryItem {
  id: string
  storage_path: string
  title: string
  description: string
  filename: string
  tags: string[]
  created_at: string
  width: number
  height: number
}

const API = '/api/v1/gallery'

export default function GalleryGrid({ familyId }: { familyId: string }) {
  const t = useTranslations('gallery')
  const tCommon = useTranslations('common')
  const [items, setItems] = useState<GalleryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null)

  useEffect(() => {
    async function fetchItems() {
      const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null
      const headers: Record<string, string> = {}
      if (token) headers['Authorization'] = `Bearer ${token}`

      const res = await customFetch(`${API}?family_id=${familyId}`, { headers })
      if (res.ok) {
        const json = await res.json()
        setItems(json.data || [])
      }
      setLoading(false)
    }
    fetchItems()
  }, [familyId])

  const handleDelete = async (id: string) => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null
    const headers: Record<string, string> = {}
    if (token) headers['Authorization'] = `Bearer ${token}`

    await customFetch(`${API}/${id}`, { method: 'DELETE', headers })
    setItems(prev => prev.filter(i => i.id !== id))
  }

  if (loading) return <div className="text-center py-8">{tCommon('loading')}</div>

  return (
    <>
      <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-4 space-y-4">
        {items.map((item, idx) => (
          <div
            key={item.id}
            className="break-inside-avoid bg-white dark:bg-stone-800 rounded-xl shadow-md overflow-hidden cursor-pointer hover:shadow-lg transition-shadow group relative"
            onClick={() => setLightboxIdx(idx)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.storage_path}
              alt={item.title || item.filename}
              className="w-full h-auto object-cover"
              loading="lazy"
            />
            <div className="p-3">
              {item.title && <p className="font-medium text-sm truncate">{item.title}</p>}
              {item.tags?.length > 0 && (
                <div className="flex gap-1 mt-1 flex-wrap">
                  {item.tags.map(t => <span key={t} className="text-[10px] bg-gray-100 dark:bg-stone-700 px-1.5 py-0.5 rounded">{t}</span>)}
                </div>
              )}
            </div>
            <button
              onClick={e => { e.stopPropagation(); handleDelete(item.id) }}
              className="absolute top-2 right-2 bg-red-500 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity"
            >
              {t('delete')}
            </button>
          </div>
        ))}
      </div>
      {lightboxIdx !== null && (
        <GalleryLightbox
          items={items}
          currentIndex={lightboxIdx}
          onClose={() => setLightboxIdx(null)}
          onNavigate={setLightboxIdx}
        />
      )}
    </>
  )
}
