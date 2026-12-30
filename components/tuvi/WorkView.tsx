import { useTranslations } from "next-intl";
import ToolCard from "@/components/tools/ToolCard";
import type { GioiTinh } from "@/lib/tuvi/types";
import { ngheHop } from "@/lib/tuvi/xemNgay";
import Advice from "./Advice";

/** Kinds of work that go with the element of a year of birth. */
export default function WorkView({ year, gender }: { year: number; gender: GioiTinh }) {
  const t = useTranslations("tuVi");
  const { hanh, chinh, duocSinh } = ngheHop(year);
  return (
    <>
      <ToolCard title={t("workTitle")} desc={t("workNote")}>
        <div className="grid gap-5 sm:grid-cols-2">
          {[{ title: t("workOwn", { element: hanh }), list: chinh }, { title: t("workFed", { element: duocSinh.hanh, own: hanh }), list: duocSinh.nghe }].map(({ title, list }) => (
            <section key={title}>
              <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">{title}</h3>
              <ul className="mt-2 flex flex-wrap gap-2">
                {list.map((name) => <li key={name} className="rounded-full bg-stone-100 px-3 py-1.5 text-base text-stone-800 dark:bg-stone-700 dark:text-stone-100">{name}</li>)}
              </ul>
            </section>
          ))}
        </div>
      </ToolCard>
      <Advice question={{ topic: "work", who: { year, gender } }} />
    </>
  );
}
