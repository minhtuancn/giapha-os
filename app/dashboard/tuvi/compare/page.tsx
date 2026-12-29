import { getTranslations } from "next-intl/server";
import ToolPageHeader from "@/components/tools/ToolPageHeader";
import AgeMatch from "@/components/tuvi/AgeMatch";
import { loadBirths } from "@/lib/tuvi/load";

export default async function TuViComparePage() {
  const [t, people] = await Promise.all([getTranslations("tuVi"), loadBirths()]);
  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 sm:px-6">
      <ToolPageHeader title={t("compareTitle")} subtitle={t("compareDesc")} />
      <AgeMatch people={people} />
    </div>
  );
}
