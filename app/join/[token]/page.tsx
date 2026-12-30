import { XCircle } from "@phosphor-icons/react/ssr";
import { getDb } from "@/lib/db";
import LoginForm from "@/components/LoginForm";
import { getUser } from "@/utils/auth/queries";
import JoinForm from "./JoinForm";
import config from "@/app/config";
import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

interface Props {
  params: Promise<{ token: string }>;
}

export default async function JoinPage({ params }: Props) {
  const { token } = await params;
  const t = await getTranslations("join");
  const db = getDb();
  const user = await getUser();

  // Verify token is valid
  const { data: inv } = await db
    .from("invitations")
    .select("id, branch_id, role, email, max_uses, uses_count, expires_at, paused_at, family:families(name), branch:branches(family:families(name))")
    .eq("token", token)
    .maybeSingle();

  if (!inv) {
    return (
      <div className="min-h-screen bg-stone-50 dark:bg-stone-900 flex items-center justify-center p-4">
        <div className="max-w-sm w-full text-center bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm p-8">
          <XCircle weight="duotone" className="mx-auto mb-4 size-12 text-rose-600 dark:text-rose-400" />
          <h1 className="text-xl font-bold text-stone-800 mb-2 dark:text-stone-100">{t("invalidTitle")}</h1>
          <p className="text-stone-500 dark:text-stone-400 text-sm mb-6">
            {t("invalidDescription")}
          </p>
          <Link
            href="/login"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-600 text-white font-semibold text-sm hover:bg-teal-700 transition-colors"
          >
            {t("goToLogin")}
          </Link>
        </div>
      </div>
    );
  }

  const isExpired = inv.expires_at ? new Date(inv.expires_at) < new Date() : false;
  const isFull = inv.uses_count >= inv.max_uses;

  if (isExpired || isFull || inv.paused_at) {
    return (
      <div className="min-h-screen bg-stone-50 dark:bg-stone-900 flex items-center justify-center p-4">
        <div className="max-w-sm w-full text-center bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm p-8">
          <div className="text-4xl mb-4">⏰</div>
          <h1 className="text-xl font-bold text-stone-800 mb-2 dark:text-stone-100">
            {inv.paused_at ? t("pausedTitle") : isExpired ? t("expiredTitle") : t("fullTitle")}
          </h1>
          <p className="text-stone-500 dark:text-stone-400 text-sm mb-6">
            {t("contactAdmin")}
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-stone-100 text-stone-700 font-semibold text-sm hover:bg-stone-200 transition-colors dark:bg-stone-700 dark:text-stone-200 dark:hover:bg-stone-600"
          >
            {t("home")}
          </Link>
        </div>
      </div>
    );
  }

  const familyName: string | undefined = inv.family?.name ?? inv.branch?.family?.name;

  return (
    <div className="min-h-screen bg-[#fafaf9] dark:bg-stone-900 flex flex-col items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute inset-0 dark:hidden bg-[radial-gradient(circle_800px_at_50%_-30%,#fef3c7,transparent)] pointer-events-none" />
      <div className="relative z-10 w-full max-w-md">
        <div className="text-center mb-8">
          <Image src="/logo.svg" alt="" width={64} height={64} className="mx-auto mb-3 size-16" />
          <h1 className="text-3xl font-serif font-bold text-stone-800 dark:text-stone-100">{config.siteName}</h1>
          <p className="text-stone-500 dark:text-stone-400 mt-2 text-base">{familyName ? t("invitedTo", { family: familyName }) : t("invited")}</p>
        </div>
        {user ? (
          <JoinForm token={token} invitedRole={inv.role} />
        ) : (
          <div className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm p-6 sm:p-8">
            <p className="text-stone-500 dark:text-stone-400 text-sm text-center mb-6">
              {t("guestDescription")}
            </p>
            <LoginForm invitationToken={token} />
          </div>
        )}
      </div>
    </div>
  );
}
