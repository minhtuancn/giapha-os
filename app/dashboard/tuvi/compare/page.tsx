import PageFrame from "@/components/PageFrame";
import Tabs from "@/components/tools/Tabs";
import AgeMatch from "@/components/tuvi/AgeMatch";
import SpouseYears from "@/components/tuvi/SpouseYears";
import { loadBirths } from "@/lib/tuvi/load";
import { getProfile } from "@/utils/auth/queries";
import { getTranslations } from "next-intl/server";

export default async function CompareAgesPage() {
  const [t, profile, people] = await Promise.all([getTranslations("tuVi"), getProfile(), loadBirths()]);
  const me = profile?.linked_person_id ?? undefined;
  return (
    <PageFrame width="list" title={t("compareTitle")} description={t("compareDesc")}>
      <Tabs
        label={t("compareTitle")}
        tabs={[
          { key: "two", name: t("tabs.two"), panel: <AgeMatch people={people} initialId={me} /> },
          { key: "find", name: t("tabs.find"), panel: <SpouseYears people={people} initialId={me} /> },
        ]}
      />
      <p className="text-sm text-stone-600 dark:text-stone-300">{t("disclaimer")}</p>
    </PageFrame>
  );
}
