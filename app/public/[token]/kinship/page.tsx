import Image from "next/image";
import config from "@/app/config";
import { getDb } from "@/lib/db";
import { kinshipTermsFor } from "@/lib/kinship/terms";
import {
  maskPublicPerson,
  PUBLIC_PERSON_COLUMNS,
  PUBLIC_RELATIONSHIP_COLUMNS,
  resolvePublicShare,
} from "@/lib/family/public-share";
import {ArrowLeft, TreeEvergreen} from "@phosphor-icons/react/ssr"
import Link from "next/link";
import KinshipFinder from "@/components/KinshipFinder";
import { getTranslations } from "next-intl/server";

interface PageProps {
  params: Promise<{ token: string }>;
}

export default async function PublicKinshipPage({ params }: PageProps) {
  const { token } = await params;
  const t = await getTranslations("public");

  const familyId = await resolvePublicShare(token);

  if (!familyId) {
    return (
      <div className="min-h-screen bg-stone-50 dark:bg-stone-900 flex flex-col items-center justify-center p-4">
        <div className="max-w-md w-full text-center bg-white dark:bg-stone-800 rounded-2xl shadow-sm border border-stone-200 dark:border-stone-700 p-8">
          <TreeEvergreen weight="duotone" className="size-8 text-stone-300 mx-auto mb-4" />
          <h1 className="text-xl font-serif font-bold text-stone-800 mb-2 dark:text-stone-100">{t("invalidLinkTitle")}</h1>
          <p className="text-stone-500 text-sm dark:text-stone-400">
            {t("invalidLinkDescription")}
          </p>
        </div>
      </div>
    );
  }

  const db = getDb(familyId);
  const [{ data: persons }, { data: relationships }] = await Promise.all([
    db
      .from("persons")
      .select(PUBLIC_PERSON_COLUMNS)
      .order("generation", { ascending: true, nullsFirst: false })
      .execute(),
    db.from("relationships").select(PUBLIC_RELATIONSHIP_COLUMNS).execute(),
  ]);

  return (
    <div className="min-h-screen bg-stone-50 dark:bg-stone-900 flex flex-col">
      <header className="sticky top-0 z-20 bg-white/90 dark:bg-stone-800/90 backdrop-blur border-b border-stone-200 dark:border-stone-700">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Image src="/logo.svg" alt="" width={28} height={28} className="size-7 shrink-0" />
            <h1 className="font-serif font-bold text-stone-800 text-lg dark:text-stone-100">{config.siteName}</h1>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <Link
              href={`/public/${token}`}
              className="flex items-center gap-1.5 text-stone-500 hover:text-stone-700 transition-colors dark:text-stone-400 dark:hover:text-stone-200"
            >
              <ArrowLeft weight="bold" className="size-4" />
              {t("list")}
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-3xl mx-auto w-full px-4 sm:px-6 py-6">
        <div className="mb-6">
          <h2 className="text-xl font-serif font-bold text-stone-800 dark:text-stone-100">{t("kinshipTitle")}</h2>
          <p className="text-stone-500 dark:text-stone-400 mt-1 text-sm">
            {t("kinshipDescription")}
          </p>
        </div>

        <KinshipFinder
          persons={(persons ?? []).map(maskPublicPerson) as any}
          relationships={(relationships ?? []) as any}
          terms={await kinshipTermsFor(familyId)}
        />
      </main>

      <footer className="border-t border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 py-4 text-center text-xs text-stone-500 dark:text-stone-400">
        {config.siteName} · {t("publicView")}
      </footer>
    </div>
  );
}
