import { getTranslations } from "next-intl/server";
import ToolPageHeader from "@/components/tools/ToolPageHeader";
import TuViStudio from "@/components/tuvi/TuViStudio";
import { loadBirths } from "@/lib/tuvi/load";
import { getProfile } from "@/utils/auth/queries";

export default async function TuViPage() {
  const [t, profile, people] = await Promise.all([getTranslations("tuVi"), getProfile(), loadBirths()]);
  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <ToolPageHeader title={t("title")} subtitle={t("description")} />
      <TuViStudio people={people} initialId={profile?.linked_person_id ?? undefined} />
    </div>
  );
}
