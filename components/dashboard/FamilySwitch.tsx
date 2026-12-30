"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import SearchSelect from "@/components/SearchSelect";

/** Chooses the family whose numbers the first page shows. */
export default function FamilySwitch({ value, families }: { value: string; families: Array<{ slug: string; name: string }> }) {
  const t = useTranslations("personalHome");
  const router = useRouter();
  const [moving, startMoving] = useTransition();
  return (
    <div className={`w-full sm:w-80 ${moving ? "opacity-60" : ""}`} aria-busy={moving}>
      <SearchSelect
        label={t("chooseFamily")}
        value={value}
        options={families.map(({ slug, name }) => ({ value: slug, label: name }))}
        onChange={(slug) => startMoving(() => router.push(`/dashboard?family=${encodeURIComponent(slug)}`, { scroll: false }))}
      />
    </div>
  );
}
