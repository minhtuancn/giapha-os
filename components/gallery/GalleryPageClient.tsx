'use client'

import { useRouter } from 'next/navigation'
import GalleryUpload from '@/components/gallery/GalleryUpload'
import GalleryGrid from '@/components/gallery/GalleryGrid'
import { useTranslations } from 'next-intl'

interface GalleryPageClientProps {
  familyId: string
}

export default function GalleryPageClient({ familyId }: GalleryPageClientProps) {
  const router = useRouter()
  const t = useTranslations('gallery')

  return (
    <div className="max-w-6xl mx-auto py-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t('title')}</h1>
        <GalleryUpload
          familyId={familyId}
          onUploaded={() => router.refresh()}
        />
      </div>
      <GalleryGrid familyId={familyId} />
    </div>
  )
}
