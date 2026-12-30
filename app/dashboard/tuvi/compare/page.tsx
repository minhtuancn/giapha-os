import PageFrame from "@/components/PageFrame";
import { getTranslations } from "next-intl/server";
import AgeMatch from "@/components/tuvi/AgeMatch";
import { loadBirths } from "@/lib/tuvi/load";

export default async function TuViComparePage() {
  const [t, people] = await Promise.all([getTranslations("tuVi"), loadBirths()]);
  return (
    <PageFrame width="list" title={t("compareTitle")} description={t("compareDesc")}>
      <AgeMatch people={people} />
    </PageFrame>
  );
}
