'use client'

import { useTranslations } from 'next-intl'

interface GalleryItem {
  id: string
  storage_path: string
  title: string
  filename: string
}

export default function GalleryLightbox({
  items, currentIndex, onClose, onNavigate,
}: {
  items: GalleryItem[]
  currentIndex: number
  onClose: () => void
  onNavigate: (idx: number) => void
}) {
  const t = useTranslations('gallery')
  const item = items[currentIndex]

  return (
    <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center" onClick={onClose}>
      <button aria-label={t('closeLightbox')} onClick={onClose} className="absolute top-4 right-4 text-white text-2xl">&times;</button>
      {currentIndex > 0 && (
        <button aria-label={t('previousImage')} onClick={e => { e.stopPropagation(); onNavigate(currentIndex - 1) }}
          className="absolute left-4 text-white text-3xl hover:text-stone-300">&lsaquo;</button>
      )}
      {currentIndex < items.length - 1 && (
        <button aria-label={t('nextImage')} onClick={e => { e.stopPropagation(); onNavigate(currentIndex + 1) }}
          className="absolute right-4 text-white text-3xl hover:text-stone-300">&rsaquo;</button>
      )}
      <div onClick={e => e.stopPropagation()} className="max-w-[90vw] max-h-[90vh]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={item?.storage_path} alt={item?.title || item?.filename}
          className="max-w-full max-h-[85vh] object-contain rounded-lg" />
        {item?.title && <p className="text-white text-center mt-2">{item.title}</p>}
      </div>
    </div>
  )
}
