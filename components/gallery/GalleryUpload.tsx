'use client'

import { CircleNotch, ImageSquare, UploadSimple } from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { customFetch } from "@/utils/api/fetch";

export interface AlbumOption {
  id: string
  name: string
}

/** Named one by one, so that an iPhone sends a JPEG instead of its own HEIC. */
const TYPES = 'image/jpeg,image/png,image/webp,image/gif'
const MAX_SIZE = 20 * 1024 * 1024

export default function GalleryUpload({
  familyId, albums = [], onUploaded,
}: {
  familyId: string
  albums?: AlbumOption[]
  onUploaded: () => void
}) {
  const t = useTranslations('gallery')
  const tActions = useTranslations('actions')
  const [open, setOpen] = useState(false)
  const [files, setFiles] = useState<File[]>([])
  const [title, setTitle] = useState('')
  const [tags, setTags] = useState('')
  const [albumId, setAlbumId] = useState('')
  const [done, setDone] = useState<number | null>(null)
  const [errors, setErrors] = useState<string[]>([])
  const uploading = done !== null

  useEffect(() => {
    if (!open || uploading) return
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false) }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, uploading])

  const choose = (chosen: Iterable<File>) => {
    setFiles([...chosen].filter((file) => !file.type || file.type.startsWith('image/')))
    setErrors([])
  }

  /** Sends one photo; gives back what went wrong. */
  const send = async (file: File): Promise<string | null> => {
    if (file.size > MAX_SIZE) return t('tooLarge', { name: file.name })
    const body = new FormData()
    body.append('file', file)
    body.append('family_id', familyId)
    body.append('title', title)
    body.append('tags', tags)
    if (albumId) body.append('album_id', albumId)
    try {
      const response = await customFetch('/api/v1/gallery/upload', { method: 'POST', headers: { 'x-family-id': familyId }, body })
      if (response.ok) return null
      const { code } = await response.json().catch(() => ({ code: '' }))
      if (code === 'INVALID_TYPE') return t('unreadable', { name: file.name })
      if (code === 'UNAUTHORIZED') return t('authRequired')
    } catch { /* No connection: said below. */ }
    return t('fileFailed', { name: file.name })
  }

  const handleUpload = async () => {
    setErrors([])
    const failed: File[] = []
    const reasons: string[] = []
    for (const [index, file] of files.entries()) {
      setDone(index)
      const reason = await send(file)
      if (reason) {
        failed.push(file)
        reasons.push(reason)
      }
    }
    setDone(null)
    // Those that arrived are not sent again.
    setFiles(failed)
    setErrors([...new Set(reasons)])
    if (failed.length < files.length) onUploaded()
    if (!failed.length) {
      setOpen(false)
      setTitle('')
      setTags('')
      setAlbumId('')
    }
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn-primary min-h-11">
        <UploadSimple weight="bold" className="size-5" aria-hidden="true" /> {t('uploadButton')}
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => !uploading && setOpen(false)}>
          <div role="dialog" aria-modal="true" aria-labelledby="gallery-upload-title" className="max-h-full w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl bg-white p-6 dark:bg-stone-800" onClick={e => e.stopPropagation()}>
            <h3 id="gallery-upload-title" className="text-lg font-bold">{t('uploadTitle')}</h3>
            {errors.length > 0 && (
              <ul role="alert" className="space-y-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-base text-rose-800 dark:border-rose-800 dark:bg-rose-900/20 dark:text-rose-200">
                {errors.map((error) => <li key={error} className="break-words">{error}</li>)}
              </ul>
            )}
            <label
              className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-stone-300 p-6 text-center text-base text-stone-600 hover:border-teal-500 has-focus-visible:outline-2 has-focus-visible:outline-teal-600 dark:border-stone-600 dark:text-stone-300"
              onDragOver={e => e.preventDefault()}
              onDrop={e => { e.preventDefault(); if (!uploading) choose(e.dataTransfer.files) }}
            >
              <ImageSquare weight="duotone" className="size-9 text-teal-600" aria-hidden="true" />
              {files.length ? t('filesSelected', { count: files.length }) : t('dragOrClick')}
              <input type="file" multiple accept={TYPES} disabled={uploading} className="sr-only"
                onChange={e => { choose(e.target.files ?? []); e.target.value = '' }} />
            </label>
            <input type="text" aria-label={t('titlePlaceholder')} placeholder={t('titlePlaceholder')} value={title}
              onChange={e => setTitle(e.target.value)} className="input-base min-h-11 w-full" />
            <input type="text" aria-label={t('tagsPlaceholder')} placeholder={t('tagsPlaceholder')} value={tags}
              onChange={e => setTags(e.target.value)} className="input-base min-h-11 w-full" />
            {albums.length > 0 && (
              <select aria-label={t('albumSection')} value={albumId} onChange={e => setAlbumId(e.target.value)}
                className="input-base min-h-11 w-full">
                <option value="">{t('noAlbum')}</option>
                {albums.map(a => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setOpen(false)} disabled={uploading} className="btn min-h-11">{tActions('cancel')}</button>
              <button type="button" onClick={handleUpload} disabled={uploading || !files.length} className="btn-primary min-h-11">
                {uploading && <CircleNotch className="size-5 animate-spin" aria-hidden="true" />}
                {uploading ? t('sending', { done: done + 1, total: files.length }) : tActions('upload')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
