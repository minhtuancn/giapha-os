import config from "@/app/config";
import { getDb } from "@/lib/db";
import { timingSafeEqual } from "crypto";
import {ArrowLeft, TreeEvergreen} from "@phosphor-icons/react"
import Link from "next/link";
import KinshipFinder from "@/components/KinshipFinder";
import { getTranslations } from "next-intl/server";

interface PageProps {
  params: Promise<{ token: string }>;
}

export default async function PublicKinshipPage({ params }: PageProps) {
  const { token } = await params;
  const t = await getTranslations("public");

  const db = getDb();

  const [{ data: tokenSetting }, { data: enabledSetting }] = await Promise.all([
    db.from("family_settings").select("setting_value").eq("setting_key", "public_share_token").maybeSingle(),
    db.from("family_settings").select("setting_value").eq("setting_key", "public_share_enabled").maybeSingle(),
  ]);

  const isEnabled = enabledSetting?.setting_value === "true";
  const storedToken = tokenSetting?.setting_value ?? "";
  const isValidToken =
    storedToken.length > 0 &&
    token.length === storedToken.length &&
    timingSafeEqual(Buffer.from(token), Buffer.from(storedToken));

  if (!isEnabled || !isValidToken) {
    return (
      <div className="min-h-screen bg-stone-50 dark:bg-stone-900 flex flex-col items-center justify-center p-4">
        <div className="max-w-md w-full text-center bg-white dark:bg-stone-800 rounded-2xl shadow-sm border border-stone-200 dark:border-stone-700 p-8">
          <TreeEvergreen weight="duotone" className="size-8 text-stone-300 mx-auto mb-4" />
          <h1 className="text-xl font-serif font-bold text-stone-800 mb-2">{t("invalidLinkTitle")}</h1>
          <p className="text-stone-500 text-sm">
            {t("invalidLinkDescription")}
          </p>
        </div>
      </div>
    );
  }

  const [{ data: persons }, { data: relationships }] = await Promise.all([
    db
      .from("persons")
      .select("id, full_name, gender, birth_year, death_year, is_deceased, is_in_law, generation, birth_order, avatar_url")
      .order("generation", { ascending: true, nullsFirst: false })
      .execute(),
    db.from("relationships").select("*").execute(),
  ]);

  return (
    <div className="min-h-screen bg-stone-50 dark:bg-stone-900 flex flex-col">
      <header className="sticky top-0 z-20 bg-white/90 dark:bg-stone-800/90 backdrop-blur border-b border-stone-200 dark:border-stone-700">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <TreeEvergreen weight="duotone" className="size-5 text-amber-600 shrink-0" />
            <h1 className="font-serif font-bold text-stone-800 text-lg">{config.siteName}</h1>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <Link weight="duotone"
              href={`/public/${token}`}
              className="flex items-center gap-1.5 text-stone-500 hover:text-stone-700 transition-colors"
            >
              <ArrowLeft weight="duotone" className="size-4" />
              {t("list")}
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-3xl mx-auto w-full px-4 sm:px-6 py-6">
        <div className="mb-6">
          <h2 className="text-xl font-serif font-bold text-stone-800">{t("kinshipTitle")}</h2>
          <p className="text-stone-500 dark:text-stone-400 mt-1 text-sm">
            {t("kinshipDescription")}
          </p>
        </div>

        <KinshipFinder
          persons={(persons ?? []) as any}
          relationships={(relationships ?? []) as any}
        />
      </main>

      <footer className="border-t border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 py-4 text-center text-xs text-stone-400">
        {config.siteName} · {t("publicView")}
      </footer>
    </div>
  );
}
