import { getDb , getDb} from "@/lib/db"
import GalleryGrid from '@/components/gallery/GalleryGrid'
import GalleryUpload from '@/components/gallery/GalleryUpload'

export default async function GalleryPage() {
  const db = getDb()
  const { data: families } = await db.from('families').select('id').limit(1).execute()
  const familyId = families?.[0]?.id || ''
  const { data: users } = await db.from('users').select('id').limit(1).execute()
  const userId = users?.[0]?.id || ''

  return (
    <div className="max-w-6xl mx-auto py-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Phòng trưng bày</h1>
        <GalleryUpload familyId={familyId} userId={userId} onUploaded={() => {}} />
      </div>
      <GalleryGrid familyId={familyId} />
    </div>
  )
}
