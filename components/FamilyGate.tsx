"use client";

import { TreeStructure } from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { useUser } from "@/components/UserProvider";

/** Pages that show the data of one family and have nothing to show without it. */
const FAMILY_PAGES = new Set([
  "ai-relationship", "announcements", "branches", "cemeteries", "couples", "data", "events", "family-events", "gallery", "graves",
  "history", "invitations", "kinship", "lineage", "link-relatives", "map", "members", "publish", "stats", "timeline", "tree",
]);

/** Someone without a family is shown how to get one, in place of an error. */
export default function FamilyGate({ children }: { children: ReactNode }) {
  const t = useTranslations("familyGate");
  const { family, user } = useUser();
  const page = usePathname()?.split("/")[2] ?? "";
  if (!user || family.canView || !FAMILY_PAGES.has(page)) return children;
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <TreeStructure weight="duotone" className="size-16 text-teal-700 dark:text-teal-300" aria-hidden="true" />
      <h1 className="font-serif text-2xl font-bold text-stone-900 dark:text-stone-100">{t("title")}</h1>
      <p className="text-base text-stone-700 dark:text-stone-200">{t("description")}</p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link href="/families/new" className="btn-primary min-h-11">{t("create")}</Link>
        <Link href="/dashboard" className="btn min-h-11">{t("join")}</Link>
      </div>
    </main>
  );
}
