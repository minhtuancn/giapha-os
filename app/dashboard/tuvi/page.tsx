import { getProfile } from '@/utils/supabase/queries'
import TuViChart from '@/components/tuvi/TuViChart'

export default async function TuViPage() {
  const profile = await getProfile()

  return (
    <div className="max-w-5xl mx-auto py-6 space-y-6">
      <h1 className="text-2xl font-bold">Lá Số Tử Vi</h1>
      <TuViChart memberId={profile?.linked_person_id ?? undefined} />
    </div>
  )
}
