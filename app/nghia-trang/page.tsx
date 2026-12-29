import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import SharedSites from "@/components/sites/SharedSites";
import { countGraves, getSites } from "@/lib/sites/server";
import { getUser } from "@/utils/auth/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("sites");
  return { title: t("listTitle"), description: t("listHint") };
}

export default async function SharedCemeteriesPage() {
  const [t, user, sites] = await Promise.all([getTranslations("sites"), getUser(), getSites()]);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="title">{t("publicTitle")}</h1>
        {user ? (
          <Link href="/dashboard/cemeteries" className="btn min-h-11">
            {t("myFamily")}
          </Link>
        ) : (
          <Link href="/login" className="btn min-h-11">
            {t("signIn")}
          </Link>
        )}
      </div>
      <SharedSites sites={sites} counts={await countGraves(sites.map(({ id }) => id))} canPropose={user !== null} />
    </>
  );
}
