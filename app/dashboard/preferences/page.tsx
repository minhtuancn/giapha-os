import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import DisplaySettings from "@/components/DisplaySettings";
import InstallApp from "@/components/InstallApp";
import PageFrame, { PageSection } from "@/components/PageFrame";
import UserPreferencesForm from "@/components/UserPreferencesForm";
import { getActiveFamilyDb } from "@/utils/auth/family-access";
import { getUser } from "@/utils/auth/queries";
import { getUserPreferences } from "./actions";

/** How the app looks here, and what the account opens first. */
export default async function PreferencesPage() {
  if (!(await getUser())) redirect("/login");
  const [t, db, preferences] = await Promise.all([getTranslations("preferences"), getActiveFamilyDb(), getUserPreferences()]);
  const [persons, branches] = await Promise.all([
    db.from("persons").select("id, full_name, birth_year, generation").order("generation").order("full_name").execute(),
    db.from("branches").select("id, name").order("name").execute(),
  ]);
  return (
    <PageFrame width="reading" title={t("title")} description={t("description")}>
      <InstallApp />
      <PageSection title={t("displayTitle")} description={t("displayHint")}>
        <DisplaySettings />
      </PageSection>
      <PageSection title={t("treeTitle")} description={t("treeHint")}>
        <UserPreferencesForm persons={persons.data ?? []} branches={branches.data ?? []} initialPrefs={preferences} />
      </PageSection>
    </PageFrame>
  );
}
