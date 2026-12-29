import { FlowerLotus, Globe, MapPin } from "@phosphor-icons/react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import TombPicture from "@/components/graves/TombPicture";
import type { MemberLinks } from "@/lib/family/member-details";
import { tombStyle } from "@/lib/graves/tomb";
import type { GraveRecord } from "@/types";

/** Where a member rests, at the top of their profile. */
export default function MemberGraveCard({ grave, shared }: { grave: GraveRecord | null; shared: MemberLinks["sharedGrave"] }) {
  const t = useTranslations("graveCare");
  const tGraves = useTranslations("graves");
  const id = grave?.id ?? shared?.id;
  if (!id) return null;
  const place = grave ? [grave.cemetery_name, grave.cemetery_address].filter(Boolean).join(", ") : shared?.cemetery;
  const words = grave?.headstone_text || grave?.epitaph;
  return (
    <section aria-label={tGraves("restingPlace")} className="mt-6 flex flex-col gap-4 rounded-3xl border border-stone-200 bg-white p-4 sm:flex-row sm:items-center sm:p-5 dark:border-stone-700 dark:bg-stone-900">
      {grave && <TombPicture style={tombStyle(grave.tomb_style, grave.grave_status)} className="h-20 w-32 shrink-0 self-center" />}
      <div className="min-w-0 flex-1">
        <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">{tGraves("restingPlace")}</h2>
        {!grave && shared && <p className="text-base text-stone-700 dark:text-stone-200">{tGraves("restsWith", { name: shared.owner })}</p>}
        <p className="text-base text-stone-600 dark:text-stone-300">{place || t("unnamedCemetery")}</p>
        {words && <p className="mt-1 line-clamp-2 font-serif text-stone-600 italic dark:text-stone-300">{words}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        <Link href={`/dashboard/graves/${id}`} className="btn-primary min-h-11">
          <FlowerLotus weight="duotone" className="size-4" aria-hidden="true" />
          {t("openRecord")}
        </Link>
        {grave?.gps_lat != null && grave.gps_lng != null && (
          <Link href={`/dashboard/cemetery-map?grave=${id}`} className="btn min-h-11">
            <MapPin weight="duotone" className="size-4" aria-hidden="true" />
            {t("openMap")}
          </Link>
        )}
        {grave?.public_memorial && (
          <Link href={`/memorial/${grave.person_id}`} className="btn min-h-11">
            <Globe weight="duotone" className="size-4" aria-hidden="true" />
            {t("openMemorial")}
          </Link>
        )}
      </div>
    </section>
  );
}
