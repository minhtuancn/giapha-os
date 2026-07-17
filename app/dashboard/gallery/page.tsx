import { getDb } from "@/lib/db"
import GalleryPageClient from '@/components/gallery/GalleryPageClient'

export default async function GalleryPage() {
  const db = getDb()
  const { data: families } = await db.from('families').select('id').limit(1).execute()
  const familyId = families?.[0]?.id || ''

  return <GalleryPageClient familyId={familyId} />
}
