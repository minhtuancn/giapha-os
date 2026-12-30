import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import PasswordForm from "@/components/account/PasswordForm";
import ProfileForm from "@/components/account/ProfileForm";
import WhoAmI from "@/components/account/WhoAmI";
import LinkedAccounts from "@/components/LinkedAccounts";
import PageFrame, { PageSection } from "@/components/PageFrame";
import PasskeySettings from "@/components/PasskeySettings";
import PersonPhoto from "@/components/PersonPhoto";
import UserSessionSettings from "@/components/UserSessionSettings";
import { hasPassword } from "@/lib/auth/password";
import { askerIn, whoAmI } from "@/lib/proposals/server";
import { getAccounts } from "@/utils/accountNames";
import { getActiveFamilyId } from "@/utils/auth/family-access";
import { getProfile, getUser } from "@/utils/auth/queries";
import { getUserFamilies } from "@/utils/familyAuth";

const ROLES: Record<string, string> = { owner: "roleOwner", admin: "roleAdmin", editor: "roleEditor" };

export default async function AccountPage() {
  const user = await getUser();
  if (!user) redirect("/login");
  const [t, tFamilies, profile, accounts, families, protectedByPassword, who] = await Promise.all([
    getTranslations("account"),
    getTranslations("families"),
    getProfile(user.id),
    getAccounts([user.id]),
    getUserFamilies(user.id),
    hasPassword(user.id),
    getActiveFamilyId().then((familyId) => askerIn(user.id, familyId)),
  ]);
  const self = who && (await whoAmI(who));
  const account = accounts.get(user.id);
  const shownIn = families.find(({ id }) => id === who?.familyId)?.name;

  return (
    <PageFrame width="reading" title={t("title")} description={t("description")}>
      <div className="flex items-center gap-4">
        <PersonPhoto src={account?.avatar_url} gender={account?.gender} className="size-20" />
        <div className="min-w-0">
          <p className="font-serif text-xl font-bold break-words text-stone-900 dark:text-stone-100">{account?.full_name || user.email}</p>
          <p className="text-base break-words text-stone-600 dark:text-stone-300">{t("photoHint")}</p>
        </div>
      </div>

      <PageSection title={t("profile")}>
        <ProfileForm email={user.email} name={profile?.full_name ?? ""} phone={profile?.phone_number ?? ""} />
      </PageSection>

      {self && (
        <PageSection id="self" title={t("self")} description={shownIn && t("selfHint", { family: shownIn })}>
          <WhoAmI {...self} />
        </PageSection>
      )}

      <PageSection title={t("families")}>
        {families.length === 0 ? (
          <p className="text-base text-stone-600 dark:text-stone-300">{t("noFamilies")}</p>
        ) : (
          <ul className="divide-y divide-stone-100 dark:divide-stone-700">
            {families.map((family) => (
              <li key={family.id}>
                <Link href={`/f/${family.slug}/dashboard`} className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 py-2 text-base hover:text-teal-700 dark:hover:text-teal-300">
                  <span className="font-semibold">{family.name}</span>
                  <span className="text-stone-600 dark:text-stone-300">{tFamilies(ROLES[family.my_role] ?? "roleMember")}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </PageSection>

      <PageSection id="password" title={t("password")} description={t("passwordHint")}>
        <PasswordForm hasPassword={protectedByPassword} />
      </PageSection>

      <PageSection id="linked" title={t("linked")}>
        <LinkedAccounts />
      </PageSection>

      <PasskeySettings />
      <UserSessionSettings />
    </PageFrame>
  );
}
