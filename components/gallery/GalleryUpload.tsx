'use client'

import { useState, useRef } from 'react'
import { useTranslations } from 'next-intl'
import { customFetch } from "@/utils/api/fetch";
import { readableError } from "@/utils/readableError";

export interface AlbumOption {
  id: string
  name: string
}

export default function GalleryUpload({
  familyId, albums = [], onUploaded,
}: {
  familyId: string
  albums?: AlbumOption[]
  onUploaded: () => void
}) {
  const t = useTranslations('gallery')
  const tActions = useTranslations('actions')
  const tCommon = useTranslations('common')
  const [open, setOpen] = useState(false)
  const [files, setFiles] = useState<File[]>([])
  const [title, setTitle] = useState('')
  const [tags, setTags] = useState('')
  const [albumId, setAlbumId] = useState('')
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const handleUpload = async () => {
    if (!files.length) return
    setUploading(true)
    setError('')

    const token = localStorage.getItem('access_token')
    if (!token) {
      setError(t('authRequired'))
      setUploading(false)
      return
    }

    try {
      for (const file of files) {
        const formData = new FormData()
        formData.append('file', file)
        formData.append('family_id', familyId)
        formData.append('title', title)
        formData.append('tags', tags)
        if (albumId) formData.append('album_id', albumId)

        const res = await customFetch(`${window.location.origin}/api/v1/gallery/upload`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}` },
          body: formData,
        })

        if (!res.ok) {
          const data = await res.json()
          throw new Error(data.error || t('uploadFailed'))
        }
      }

      setOpen(false)
      setFiles([])
      setTitle('')
      setTags('')
      setAlbumId('')
      onUploaded()
    } catch (e: unknown) {
      const message = readableError(e, t('uploadFailed'))
      setError(message)
    } finally {
      setUploading(false)
    }
  }

  return (
    <>
      <button onClick={() => setOpen(true)}
        className="px-4 py-2 bg-teal-600 text-white rounded-lg text-sm hover:bg-teal-700 transition-colors">
        + {t('uploadButton')}
      </button>
      {open && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center" onClick={() => setOpen(false)}>
          <div className="bg-white dark:bg-stone-800 rounded-2xl p-6 w-full max-w-lg space-y-4" onClick={e => e.stopPropagation()}>
            <h3 className="font-bold text-lg">{t('uploadTitle')}</h3>
            {error && (
              <div className="bg-rose-50 dark:bg-rose-900/20 border border-rose-200 text-rose-700 text-sm px-3 py-2 rounded-lg dark:border-rose-800 dark:text-rose-300">
                {error}
              </div>
            )}
            <input type="text" placeholder={t('titlePlaceholder')} value={title}
              onChange={e => setTitle(e.target.value)} className="input-base w-full" />
            <input type="text" placeholder={t('tagsPlaceholder')} value={tags}
              onChange={e => setTags(e.target.value)} className="input-base w-full" />
            {albums.length > 0 && (
              <select value={albumId} onChange={e => setAlbumId(e.target.value)}
                className="input-base w-full">
                <option value="">{t('noAlbum')}</option>
                {albums.map(a => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            )}
            <div
              className="border-2 border-dashed border-stone-300 dark:border-stone-600 rounded-xl p-8 text-center cursor-pointer hover:border-teal-400 transition-colors"
              onClick={() => inputRef.current?.click()}
            >
              {files.length ? (
                <p className="text-sm text-stone-600 dark:text-stone-400">{t('filesSelected', { count: files.length })}</p>
              ) : (
                <p className="text-sm text-stone-500 dark:text-stone-400">{t('dragOrClick')}</p>
              )}
              <input ref={inputRef} type="file" multiple accept="image/*" className="hidden"
                onChange={e => setFiles(Array.from(e.target.files || []))} />
            </div>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setOpen(false)} className="btn">{tActions('cancel')}</button>
              <button onClick={handleUpload} disabled={uploading || !files.length}
                className="btn-primary">
                {uploading ? tCommon('loading') : tActions('upload')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
