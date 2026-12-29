import BrandLogo from "@/components/BrandLogo";
import FamilyGate from "@/components/FamilyGate";
import Footer from "@/components/Footer";
import ImpersonationBanner from "@/components/ImpersonationBanner";
import LogoutButton from "@/components/LogoutButton";
import { UserProvider } from "@/components/UserProvider";
import { getFamilyPermissions } from "@/utils/auth/family-access";
import { getProfile, getUser } from "@/utils/auth/queries";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import React from "react";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getUser();
  const t = await getTranslations("dashboardWorkflow");

  if (!user) {
    redirect("/login");
  }

  const profile = await getProfile(user.id);

  if (!profile?.is_active) {
    return (
      <div className="flex-1 flex flex-col bg-stone-50 dark:bg-stone-900 text-stone-900 dark:text-stone-100 flex flex-col font-sans">
        <header className="sticky top-0 z-30 glass-panel transition-all duration-300">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <BrandLogo variant="compact" />
            </div>
            <div className="w-32">
              <LogoutButton />
            </div>
          </div>
        </header>
        <main className="flex-1 flex flex-col items-center justify-center p-4">
          <div className="max-w-md w-full text-center p-6 sm:p-8 rounded-xl sm:rounded-2xl glass-panel hover-lift fade-in">
            <div className="w-16 h-16 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center mx-auto mb-4 dark:bg-amber-900/40 dark:text-amber-400">
              <svg
                className="size-8"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                />
              </svg>
            </div>
            <h2 className="text-2xl font-serif font-bold text-stone-800 mb-2 dark:text-stone-100">
              {t("pendingApprovalTitle")}
            </h2>
            <p className="text-stone-600 dark:text-stone-300">
              {t("pendingApprovalDescription")}
            </p>
            <p className="text-stone-500 text-sm mt-4 italic dark:text-stone-400">
              {t("pendingApprovalContact")}
            </p>
          </div>
        </main>
        <Footer className="mt-auto bg-white dark:bg-stone-900 border-t border-stone-200 dark:border-stone-700" />
      </div>
    );
  }

  return (
    <UserProvider user={user} profile={profile} family={await getFamilyPermissions()}>
      <div className="flex min-h-0 flex-1 flex-col [&>*]:w-full">
        <ImpersonationBanner />
        <FamilyGate>{children}</FamilyGate>
        <Footer
          className="mt-auto bg-white dark:bg-stone-900 border-t border-stone-200 dark:border-stone-700"
          showDisclaimer={true}
        />
      </div>
    </UserProvider>
  );
}
