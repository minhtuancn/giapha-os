import { useTranslations } from "next-intl";
import { xemTuoi } from "@/lib/tuvi/tuoi";
import type { GioiTinh } from "@/lib/tuvi/types";

/** What the year of birth alone tells. */
export default function YearFacts({ year, gender }: { year: number; gender: GioiTinh }) {
  const t = useTranslations("tuVi");
  const { canChi, conGiap, napAm, hanh, mau, cungPhi } = xemTuoi(year, gender);
  const facts = [
    [t("yearName"), `${canChi} (${conGiap})`],
    [t("element"), `${hanh} (${napAm})`],
    [t("trigram"), `${cungPhi.ten}, ${cungPhi.nhom}`],
    [t("colorsGood"), mau.hop],
    [t("colorsBad"), mau.ky],
  ];
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
      {facts.map(([label, value]) => (
        <div key={label}>
          <dt className="text-sm text-stone-600 dark:text-stone-300">{label}</dt>
          <dd className="text-base font-semibold text-stone-900 dark:text-stone-100">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
