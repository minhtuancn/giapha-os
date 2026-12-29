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

export default function GalleryGrid({ familyId, albums = [], refreshKey = 0 }: { familyId: string; albums?: { id: string; name: string }[]; refreshKey?: number }) {
  const t = useTranslations('gallery')
  const tCommon = useTranslations('common')
  const [items, setItems] = useState<GalleryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null)

  useEffect(() => {
    async function fetchItems() {
      const res = await customFetch(`${API}?family_id=${familyId}`, { headers: { 'x-family-id': familyId } }).catch(() => null)
      if (res?.ok) {
        const json = await res.json()
        setItems(json.data || [])
      }
      setError(res?.ok ? null : tCommon('loadFailed'))
      setLoading(false)
    }
    fetchItems()
  }, [familyId, refreshKey, tCommon])

  const handleDelete = async (id: string) => {
    if (!window.confirm(t('deleteConfirm'))) return
    const res = await customFetch(`${API}/${id}`, { method: 'DELETE', headers: { 'x-family-id': familyId } }).catch(() => null)
    setError(res?.ok ? null : t('deleteFailed'))
    if (res?.ok) setItems(prev => prev.filter(i => i.id !== id))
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
                {item.tags.map(tag => <span key={tag} className="text-xs bg-stone-100 dark:bg-stone-700 px-1.5 py-0.5 rounded">{tag}</span>)}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={e => { e.stopPropagation(); handleDelete(item.id) }}
            className="absolute top-2 right-2 min-h-11 rounded-lg bg-rose-700 px-3 text-sm font-semibold text-white transition-opacity focus-visible:opacity-100 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:focus-visible:opacity-100"
          >
            {t('delete')}
          </button>
        </div>
      ))}
    </div>
  )

  // As they stand on the page, so that a tap opens the photo under the finger.
  const allItems = [...ungrouped, ...[...grouped.values()].flat()]
  let offset = ungrouped.length

  return (
    <>
      {error && <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-base text-rose-800 dark:border-rose-800 dark:bg-rose-900/20 dark:text-rose-200">{error}</p>}
      {items.length === 0 && !error && (
        <div className="py-16 text-center" role="status">
          <ImageSquare weight="duotone" className="mx-auto size-10 text-stone-300 dark:text-stone-600" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-stone-700 dark:text-stone-200">{t("empty")}</p>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">{t("emptyHint")}</p>
        </div>
      )}

      {ungrouped.length > 0 && (
        <section className="mb-8">
          <h2 className="text-lg font-semibold mb-3">{t('noAlbum')}</h2>
          {renderGrid(ungrouped, 0)}
        </section>
      )}

      {Array.from(grouped.entries()).map(([album, list]) => {
        const section = (
          <section key={list[0].id} className="mb-8">
            <h2 className="text-lg font-semibold mb-3">{albums.find(({ id }) => id === album)?.name ?? t('albumSection')}</h2>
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
