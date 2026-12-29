'use client'

import { useLoad } from '@/hooks/useLoad'
import { useCallback, useState } from 'react'
import GalleryUpload, { AlbumOption } from '@/components/gallery/GalleryUpload'
import GalleryGrid from '@/components/gallery/GalleryGrid'
import { useTranslations } from 'next-intl'
import { customFetch } from '@/utils/api/fetch'
import { FolderPlus, Trash } from '@phosphor-icons/react'
import { readableError } from "@/utils/readableError";

interface Album {
  id: string
  name: string
  description: string
  created_at: string
}

interface GalleryPageClientProps {
  familyId: string
}

export default function GalleryPageClient({ familyId }: GalleryPageClientProps) {
  const t = useTranslations('gallery')
  const [albums, setAlbums] = useState<Album[]>([])
  const [newAlbumName, setNewAlbumName] = useState('')
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [galleryVersion, setGalleryVersion] = useState(0)

  const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null
  const headers: Record<string, string> = {}
  if (token) headers['Authorization'] = `Bearer ${token}`
  headers['x-family-id'] = familyId

  const fetchAlbums = useCallback(async () => {
    if (!familyId) return
    const tk = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null
    const h: Record<string, string> = {}
    if (tk) h['Authorization'] = `Bearer ${tk}`
    h['x-family-id'] = familyId
    try {
      const res = await customFetch(`/api/v1/gallery/albums?family_id=${familyId}`, { headers: h })
      if (res.ok) {
        const json = await res.json()
        setAlbums(json.albums || [])
      }
    } catch { /* ignore */ }
  }, [familyId])

  useLoad(fetchAlbums)

  const handleCreateAlbum = async () => {
    if (!newAlbumName.trim()) return
    setCreating(true)
    setError(null)
    try {
      const res = await customFetch(`/api/v1/gallery/albums?family_id=${familyId}`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ name: newAlbumName.trim() }),
      })
      if (!res.ok) {
        const j = await res.json().catch(() => null)
        throw new Error(j?.error || t('createAlbumFailed'))
      }
      setNewAlbumName('')
      await fetchAlbums()
    } catch (e) {
      setError(readableError(e, t('createAlbumFailed')))
    } finally {
      setCreating(false)
    }
  }

  const handleDeleteAlbum = async (id: string) => {
    if (!window.confirm(t('deleteAlbumConfirm'))) return
    try {
      const res = await customFetch(`/api/v1/gallery/albums?id=${id}&family_id=${familyId}`, {
        method: 'DELETE',
        headers,
      })
      if (!res.ok) throw new Error(t('deleteAlbumFailed'))
      await fetchAlbums()
    } catch (e) {
      setError(readableError(e, t('deleteAlbumFailed')))
    }
  }

  const albumOptions: AlbumOption[] = albums.map(a => ({ id: a.id, name: a.name }))

  if (!familyId) {
    return (
      <main className="mx-auto flex min-h-64 max-w-6xl items-center px-4 py-6 sm:px-6" role="status">
        <p className="text-sm text-stone-600 dark:text-stone-300">{t("familyRequired")}</p>
      </main>
    )
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{t('title')}</h1>
        <div className="flex items-center gap-2">
          <GalleryUpload familyId={familyId} albums={albumOptions} onUploaded={() => setGalleryVersion((version) => version + 1)} />
        </div>
      </div>

      {/* Album manager */}
      <div className="bg-white/80 dark:bg-stone-800/80 border border-stone-200/60 dark:border-stone-700/60 rounded-2xl p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <FolderPlus weight="duotone" className="size-5 text-amber-600 dark:text-amber-400" />
          <input
            type="text"
            value={newAlbumName}
            onChange={e => setNewAlbumName(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') handleCreateAlbum() }}
            placeholder={t('newAlbumPlaceholder')}
            className="input-base flex-1 min-w-[180px]"
          />
          <button
            onClick={handleCreateAlbum}
            disabled={creating || !newAlbumName.trim()}
            className="px-4 py-2 bg-teal-600 text-white rounded-lg text-sm hover:bg-teal-700 transition-colors disabled:opacity-50"
          >
            {creating ? t('creating') : t('createAlbum')}
          </button>
        </div>
        {error && <p className="text-sm text-rose-600 mt-2 dark:text-rose-400">{error}</p>}
        {albums.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-3">
            {albums.map(a => (
              <span key={a.id} className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-teal-50 dark:bg-teal-900/30 border border-teal-200/60 dark:border-teal-700/50 text-sm font-medium text-teal-800 dark:text-teal-200">
                <FolderPlus weight="duotone" className="size-3.5" />
                {a.name}
                <button
                  onClick={() => handleDeleteAlbum(a.id)}
                  className="text-teal-400 hover:text-rose-500 transition-colors"
                  aria-label={t('deleteAlbum')}
                >
                  <Trash weight="duotone" className="size-3.5" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      <GalleryGrid familyId={familyId} refreshKey={galleryVersion} />
    </main>
  )
}
