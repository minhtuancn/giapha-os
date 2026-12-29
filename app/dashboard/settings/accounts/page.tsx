import { getTranslations } from "next-intl/server";
import { getProfile } from "@/utils/auth/queries";
import { redirect } from "next/navigation";
import LinkedAccounts from "@/components/LinkedAccounts";
import Link from "next/link";
import { ArrowLeft, Link as LinkIcon } from "@phosphor-icons/react/ssr";

export default async function LinkedAccountsPage() {
  const t = await getTranslations("settings.linkedAccounts");
  const profile = await getProfile();

  if (!profile) {
    redirect("/login");
  }

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/dashboard/settings"
          className="p-2 -ml-2 text-stone-500 dark:text-stone-400 hover:text-stone-600 dark:hover:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-full transition-colors"
          title={t("back")}
        >
          <ArrowLeft weight="bold" className="size-5" />
        </Link>
        <div className="flex items-center gap-3">
          <div className="p-2 bg-teal-100 rounded-xl text-teal-700 dark:bg-teal-900/40 dark:text-teal-300">
            <LinkIcon weight="duotone" className="size-5" />
          </div>
          <div>
            <h1 className="text-2xl font-serif font-bold text-stone-900 dark:text-stone-100">
              {t("title")}
            </h1>
          </div>
        </div>
      </div>

      <div className="bg-white/80 dark:bg-stone-800/80 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm p-6">
        <LinkedAccounts />
      </div>
    </main>
  );
}
