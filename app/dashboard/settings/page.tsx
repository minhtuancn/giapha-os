import NotificationSettings from "@/components/NotificationSettings";
import OcrSettings from "@/components/OcrSettings";
import PublicDashboardSettings from "@/components/PublicDashboardSettings";
import ResendEmailSettings from "@/components/ResendEmailSettings";
import TelegramSettings from "@/components/TelegramSettings";
import UserSessionSettings from "@/components/UserSessionSettings";
import PasskeySettings from "@/components/PasskeySettings";
import { getDb } from "@/lib/db";
import { getPublicShare } from "@/lib/family/public-share";
import { getActiveFamilyId, getFamilyPermissions } from "@/utils/auth/family-access";
import { getIsAdmin } from "@/utils/auth/queries";
import FamilyLinksSettings from "@/components/FamilyLinksSettings";
import {GitBranch, Link as LinkIcon, Gear, Plugs} from "@phosphor-icons/react/ssr"
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getNotificationSettings } from "./actions";
import { getTelegramZaloSettings } from "./telegram/actions";
import ThemeTemplateSettings from "./ThemeTemplateSettings";
import ApiKeySettings from "./ApiKeySettings";
import PublicShareSettings from "./PublicShareSettings";
import SocialLoginSettings from "@/components/SocialLoginSettings";

export default async function SettingsPage() {
  const t = await getTranslations("dashboardWorkflow");
  // Family settings belong to the active family; the rest apply to the whole
  // deployment and are for platform administrators only.
  const [familyId, isPlatformAdmin] = await Promise.all([getActiveFamilyId(), getIsAdmin()]);
  const { isAdmin: isFamilyAdmin } = await getFamilyPermissions(familyId);
  if (!isFamilyAdmin && !isPlatformAdmin) redirect("/dashboard/preferences");

  const db = getDb();
  const [{ data: family }, { data: publicProfile }, share] = familyId
    ? await Promise.all([
        db.from("families").select("slug").eq("id", familyId).maybeSingle(),
        db
          .from("family_public_profiles")
          .select("theme_template, is_listed_public")
          .eq("family_id", familyId)
          .maybeSingle(),
        getPublicShare(familyId),
      ])
    : [{ data: null }, { data: null }, { enabled: false, token: null }];

  const { data: settings } = isPlatformAdmin
    ? await db.from("family_settings").select("setting_key, setting_value").execute()
    : { data: [] };

  const settingsMap = Object.fromEntries(
    (settings ?? []).map((s: { setting_key: string; setting_value: string | null }) => [
      s.setting_key,
      s.setting_value,
    ]),
  );

  const { data: announcements } = await db
    .from("announcements")
    .select("*")
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false })
    .execute();

  const notificationSettings = await getNotificationSettings().catch(() => ({
    id: null,
    enabled: false,
    days_before: [7],
    email_recipients: [] as string[],
    thanh_minh_enabled: false,
  }));

  const telegramZaloSettings = await getTelegramZaloSettings().catch(() => ({
    telegram: { enabled: false, botToken: "", chatId: "", phone: "" },
    zalo: { enabled: false, webhookUrl: "" },
    triggers: { onMemberAdded: true, onFamilyEvent: true, onBirthday: true },
  }));

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex items-center gap-3">
        <div className="p-2 bg-amber-100 rounded-xl text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
          <Gear weight="duotone" className="size-5" />
        </div>
        <div>
          <h1 className="text-2xl font-serif font-bold text-stone-900 dark:text-stone-100">
            {t("headerMenu.settings")}
          </h1>
          <p className="text-sm text-stone-500 dark:text-stone-400">{t("settingsDescription")}</p>
        </div>
      </div>

      {isFamilyAdmin && (<>
      <PublicShareSettings initialEnabled={share.enabled} initialToken={share.token} />

      <ThemeTemplateSettings
        initialTheme={publicProfile?.theme_template || "classic"} 
        slug={family?.slug}
        isListedPublic={publicProfile?.is_listed_public || false}
      />

      <NotificationSettings
        initialEnabled={notificationSettings.enabled}
        initialDaysBefore={notificationSettings.days_before}
        initialEmailRecipients={notificationSettings.email_recipients}
        initialThanhMinhEnabled={notificationSettings.thanh_minh_enabled ?? false}
      />

      </>)}

      {isPlatformAdmin && (<>
      <PublicDashboardSettings
        initialEnabled={settingsMap.public_dashboard_enabled === "true"}
        initialAnnouncements={announcements ?? []}
      />

      <ApiKeySettings
        initialEnabled={settingsMap.api_key_enabled === "true"}
        initialApiKey={settingsMap.api_key_value ?? null}
      />

      <SocialLoginSettings />

      <TelegramSettings
        initialTelegram={telegramZaloSettings.telegram}
        initialZalo={telegramZaloSettings.zalo}
        initialTriggers={telegramZaloSettings.triggers}
      />

      <ResendEmailSettings
        initialApiKey={settingsMap.resend_api_key ?? null}
      />

      <OcrSettings role="admin" />
      </>)}

      {isFamilyAdmin && (<>
      {/* Family Connections */}
      <section className="p-6 bg-white/80 dark:bg-stone-800/80 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm">
        <FamilyLinksSettings />
      </section>

      {/* Branch / Chi Management quick link */}
      <Link
        href="/dashboard/settings/branches"
        className="flex items-center gap-4 p-5 bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm hover:border-teal-300 hover:shadow-md transition-all group dark:hover:border-teal-800"
      >
        <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-100 text-amber-700 group-hover:bg-teal-100 transition-colors dark:bg-amber-900/30 dark:border-amber-800 dark:text-amber-300 dark:group-hover:bg-teal-900/40">
          <GitBranch weight="duotone" className="size-5" />
        </div>
        <div>
          <p className="font-semibold text-stone-800 dark:text-stone-100">{t("settingsPage.branchManagement")}</p>
          <p className="text-sm text-stone-500 dark:text-stone-400 mt-0.5">
            {t("settingsPage.branchManagementDescription")}
          </p>
        </div>
        <span className="ml-auto text-stone-300 group-hover:text-teal-500 transition-colors">→</span>
      </Link>

      {/* Invitation Links quick link */}
      <Link
        href="/dashboard/settings/invitations"
        className="flex items-center gap-4 p-5 bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm hover:border-emerald-300 hover:shadow-md transition-all group dark:hover:border-emerald-800"
      >
        <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-700 group-hover:bg-emerald-100 transition-colors dark:bg-emerald-900/30 dark:border-emerald-800 dark:text-emerald-300 dark:group-hover:bg-emerald-900/40">
          <LinkIcon weight="duotone" className="size-5" />
        </div>
        <div>
          <p className="font-semibold text-stone-800 dark:text-stone-100">{t("settingsPage.invitationManagement")}</p>
          <p className="text-sm text-stone-500 dark:text-stone-400 mt-0.5">
            {t("settingsPage.invitationManagementDescription")}
          </p>
        </div>
        <span className="ml-auto text-stone-300 group-hover:text-emerald-500 transition-colors">→</span>
      </Link>

      {/* Outside AI apps */}
      <Link
        href="/dashboard/settings/connections"
        className="flex items-center gap-4 p-5 bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm hover:border-teal-300 hover:shadow-md transition-all group dark:hover:border-teal-800"
      >
        <div className="p-2.5 rounded-xl bg-teal-50 border border-teal-100 text-teal-700 group-hover:bg-teal-100 transition-colors dark:bg-teal-900/30 dark:border-teal-800 dark:text-teal-300 dark:group-hover:bg-teal-900/40">
          <Plugs weight="duotone" className="size-5" />
        </div>
        <div>
          <p className="font-semibold text-stone-800 dark:text-stone-100">{t("settingsPage.connections")}</p>
          <p className="text-sm text-stone-600 dark:text-stone-300 mt-0.5">{t("settingsPage.connectionsDescription")}</p>
        </div>
        <span className="ml-auto text-stone-300 group-hover:text-teal-500 transition-colors">→</span>
      </Link>

      </>)}

      {/* Linked Accounts quick link */}
      <Link
        href="/dashboard/settings/accounts"
        className="flex items-center gap-4 p-5 bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm hover:border-teal-300 hover:shadow-md transition-all group dark:hover:border-teal-800"
      >
        <div className="p-2.5 rounded-xl bg-teal-50 border border-teal-100 text-teal-700 group-hover:bg-teal-100 transition-colors dark:bg-teal-900/30 dark:border-teal-800 dark:text-teal-300 dark:group-hover:bg-teal-900/40">
          <LinkIcon weight="duotone" className="size-5" />
        </div>
        <div>
          <p className="font-semibold text-stone-800 dark:text-stone-100">{t("settingsPage.linkedAccounts")}</p>
          <p className="text-sm text-stone-500 dark:text-stone-400 mt-0.5">
            {t("settingsPage.linkedAccountsDescription")}
          </p>
        </div>
        <span className="ml-auto text-stone-300 group-hover:text-teal-500 transition-colors">→</span>
      </Link>

      {/* Active sessions */}
      <div className="mt-2">
        <UserSessionSettings />
      </div>

      {/* Passkey / Biometric */}
      <div className="mt-4">
        <PasskeySettings />
      </div>
    </main>
  );
}
