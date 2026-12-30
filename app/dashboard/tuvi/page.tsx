import PageFrame from "@/components/PageFrame";
import { getTranslations } from "next-intl/server";
import TuViStudio from "@/components/tuvi/TuViStudio";
import { loadBirths } from "@/lib/tuvi/load";
import { getProfile } from "@/utils/auth/queries";

export default async function TuViPage() {
  const [t, profile, people] = await Promise.all([getTranslations("tuVi"), getProfile(), loadBirths()]);
  return (
    <PageFrame width="list" title={t("title")} description={t("description")}>
      <TuViStudio people={people} initialId={profile?.linked_person_id ?? undefined} />
    </PageFrame>
  );
}
