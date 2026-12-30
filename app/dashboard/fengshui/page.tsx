import PageFrame from "@/components/PageFrame";
import { getTranslations } from "next-intl/server";
import FengShuiStudio from "@/components/fengshui/FengShuiStudio";
import { solar2lunar } from "@/lib/tuvi";
import { loadBirths } from "@/lib/tuvi/load";
import { getProfile } from "@/utils/auth/queries";

export default async function FengshuiPage({ searchParams }: { searchParams: Promise<{ degree?: string; person?: string }> }) {
  const [t, profile, people, asked] = await Promise.all([getTranslations("fengShui"), getProfile(), loadBirths(), searchParams]);
  const degree = Number(asked.degree);
  const today = new Date();
  return (
    <PageFrame width="list" title={t("title")} description={t("description")}>
      <FengShuiStudio
        people={people}
        initialId={asked.person ?? profile?.linked_person_id ?? undefined}
        initialDegree={Number.isInteger(degree) && degree >= 0 && degree < 360 ? degree : 180}
        thisYear={solar2lunar(today.getDate(), today.getMonth() + 1, today.getFullYear()).year}
      />
    </PageFrame>
  );
}
