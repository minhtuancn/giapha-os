import { getProfile, getUser } from '@/utils/auth/queries'
import { getUserFamilies } from '@/utils/familyAuth'
import { getDb } from '@/lib/db'
import { redirect } from 'next/navigation'
import ToolPageHeader from '@/components/tools/ToolPageHeader'
import ToolCard from '@/components/tools/ToolCard'
import TuViMemberPicker from '@/components/tuvi/TuViMemberPicker'
import { getTranslations } from 'next-intl/server'
import { StarFour, Info } from '@phosphor-icons/react/ssr'

export const dynamic = "force-dynamic";

export default async function TuViPage() {
  const user = await getUser();
  if (!user) redirect("/login");

  const [profile, t, families] = await Promise.all([
    getProfile(),
    getTranslations('tuVi'),
    getUserFamilies(user.id),
  ]);

  const defaultFamily = families[0] ?? null;
  let members: { id: string; full_name: string }[] = [];

  if (defaultFamily) {
    const db = getDb();
    const { data } = await db
      .from("persons")
      .select("id, full_name")
      .eq("family_id", defaultFamily.id)
      .order("full_name")
      .execute();
    members = (data ?? []) as { id: string; full_name: string }[];
  }

  return (
    <div className="max-w-6xl mx-auto py-6 space-y-6">
      <ToolPageHeader
        title={t('title')}
        subtitle={t('description')}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Astrology Chart — wide card */}
        <ToolCard
          icon={<StarFour weight="duotone" className="size-5" />}
          title={t('chartTitle')}
          desc={t('chartDesc')}
          className="lg:col-span-2"
        >
          <TuViMemberPicker
            members={members}
            initialMemberId={profile?.linked_person_id ?? undefined}
          />
        </ToolCard>

        {/* Guide / Legend card */}
        <ToolCard
          icon={<Info weight="duotone" className="size-5" />}
          title={t('guideTitle')}
        >
          <div className="space-y-2 text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
            <p>{t('guideText1')}</p>
            <p>{t('guideText2')}</p>
          </div>
        </ToolCard>
      </div>
    </div>
  );
}
