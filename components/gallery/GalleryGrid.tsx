'use client'

import { useState, useEffect } from 'react'
import { ImageSquare } from "@phosphor-icons/react"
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
  album_id: string | null
  created_at: string
  width: number
  height: number
}

const API = '/api/v1/gallery'

export default function GalleryGrid({ familyId, refreshKey = 0 }: { familyId: string; refreshKey?: number }) {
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
  }, [familyId, refreshKey])

  const handleDelete = async (id: string) => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null
    const headers: Record<string, string> = {}
    if (token) headers['Authorization'] = `Bearer ${token}`

    await customFetch(`${API}/${id}`, { method: 'DELETE', headers })
    setItems(prev => prev.filter(i => i.id !== id))
  }

  if (loading) {
    return <div className="py-12 text-center text-sm text-stone-500 dark:text-stone-400" aria-busy="true">{tCommon("loading")}</div>
  }

  // Group by album: album_id null → "Chưa phân loại" section
  const grouped = new Map<string, GalleryItem[]>()
  const ungrouped: GalleryItem[] = []
  for (const item of items) {
    if (item.album_id) {
      const arr = grouped.get(item.album_id) ?? []
      arr.push(item)
      grouped.set(item.album_id, arr)
    } else {
      ungrouped.push(item)
    }
  }

  const renderGrid = (list: GalleryItem[], offset: number) => (
    <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-4 space-y-4">
      {list.map((item, idx) => (
        <div
          key={item.id}
          className="break-inside-avoid bg-white dark:bg-stone-800 rounded-xl shadow-md overflow-hidden cursor-pointer hover:shadow-lg transition-shadow group relative"
          onClick={() => setLightboxIdx(offset + idx)}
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
                {item.tags.map(tag => <span key={tag} className="text-[10px] bg-stone-100 dark:bg-stone-700 px-1.5 py-0.5 rounded">{tag}</span>)}
              </div>
            )}
          </div>
          <button
            onClick={e => { e.stopPropagation(); handleDelete(item.id) }}
            className="absolute top-2 right-2 bg-rose-500 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity"
          >
            {t('delete')}
          </button>
        </div>
      ))}
    </div>
  )

  const allItems = [...items]
  let offset = 0

  return (
    <>
      {items.length === 0 && (
        <div className="py-16 text-center" role="status">
          <ImageSquare weight="duotone" className="mx-auto size-10 text-stone-300 dark:text-stone-600" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-stone-700 dark:text-stone-200">{t("empty")}</p>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">{t("dragOrClick")}</p>
        </div>
      )}

      {ungrouped.length > 0 && (
        <section className="mb-8">
          <h2 className="text-lg font-semibold mb-3">{t('noAlbum')}</h2>
          {renderGrid(ungrouped, 0)}
        </section>
      )}
      {ungrouped.length > 0 && (offset = ungrouped.length)}

      {Array.from(grouped.entries()).map(([, list]) => {
        const section = (
          <section key={list[0].id} className="mb-8">
            <h2 className="text-lg font-semibold mb-3">{t('albumSection')}</h2>
            {renderGrid(list, offset)}
          </section>
        )
        offset += list.length
        return section
      })}

      {lightboxIdx !== null && lightboxIdx >= 0 && lightboxIdx < allItems.length && (
        <GalleryLightbox
          items={allItems}
          currentIndex={lightboxIdx}
          onClose={() => setLightboxIdx(null)}
          onNavigate={setLightboxIdx}
        />
      )}
    </>
  )
}
