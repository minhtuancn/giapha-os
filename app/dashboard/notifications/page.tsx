import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getUserPreferences } from "@/app/dashboard/preferences/actions";
import NoticeChoices from "@/components/notices/NoticeChoices";
import NoticeList from "@/components/notices/NoticeList";
import PageFrame, { PageSection } from "@/components/PageFrame";
import { getUser } from "@/utils/auth/queries";

/** What the reader was told, and what they want to be told. */
export default async function NotificationsPage() {
  if (!(await getUser())) redirect("/login");
  const [t, preferences] = await Promise.all([getTranslations("notifications"), getUserPreferences()]);
  return (
    <PageFrame width="reading" title={t("myTitle")} description={t("myDescription")}>
      <NoticeList />
      <PageSection title={t("choicesTitle")} description={t("choicesHint")}>
        <NoticeChoices muted={preferences?.muted_notices ?? []} />
      </PageSection>
    </PageFrame>
  );
}
