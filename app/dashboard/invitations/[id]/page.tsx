import { getDates } from "@/lib/display";
import { getAccountNames } from "@/utils/accountNames";
import { getActiveFamilyDb, getFamilyPermissions } from "@/utils/auth/family-access";
import { redirect, notFound } from "next/navigation";
import {
  DetailHeader,
  DetailSection,
  DetailField,
  DetailBreadcrumb
} from "@/components/detail";
import {Envelope, GitBranch, User, CalendarDots, Key, Clock} from "@phosphor-icons/react/ssr"
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { getSiteUrl } from "@/utils/siteUrl";

export default async function InvitationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const t = await getTranslations("invitations");
  const { isAdmin } = await getFamilyPermissions();
  if (!isAdmin) redirect("/dashboard");

  const { id } = await params;
  const db = await getActiveFamilyDb();

  const { data: invitation, error } = await db
    .from("invitations")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !invitation) {
    notFound();
  }

  // Get branch name
  let branchName = null;
  if (invitation.branch_id) {
    const { data: branch } = await db
      .from("branches")
      .select("name")
      .eq("id", invitation.branch_id)
      .maybeSingle();
    if (branch) branchName = branch.name;
  }

  // Get inviter name if exists
  const inviterName = (await getAccountNames([invitation.invited_by])).get(invitation.invited_by ?? "");

  const isExpired = invitation.expires_at && new Date(invitation.expires_at) < new Date();
  const isExhausted = invitation.uses_count >= invitation.max_uses;

  const breadcrumbItems = [
    { label: t("settings"), href: "/dashboard/settings" },
    { label: t("title"), href: "/dashboard/settings/invitations" },
    { label: t("detail") }
  ];

  const show = await getDates();
  const formattedCreatedAt = show.moment(invitation.created_at);
  const formattedExpiresAt = invitation.expires_at
    ? show.moment(invitation.expires_at)
    : null;

  const roleLabels: Record<string, string> = {
    admin: t("roleAdmin"),
    editor: t("editor"),
    member: t("member")
  };

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 *:max-w-5xl">
      <DetailBreadcrumb items={breadcrumbItems} />

      <DetailHeader
        title={t("detailTitle")}
        subtitle={invitation.email || t("noEmail")}
        backHref="/dashboard/settings/invitations"
        badge={
          <span
            className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${
              isExpired
                ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800"
                : isExhausted
                ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800"
                : "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800"
            }`}
          >
            {isExpired ? t("expired") : isExhausted ? t("exhausted") : t("active")}
          </span>
        }
      />

      <div className="space-y-6">
        <DetailSection
          title={t("invitationInfo")}
          icon={<Envelope weight="duotone" className="w-5 h-5" />}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2">
            <DetailField
              label={t("invitedEmail")}
              value={invitation.email}
              icon={<Envelope weight="duotone" className="w-4 h-4" />}
            />
            <DetailField
              label={t("grantedRole")}
              value={roleLabels[invitation.role] || invitation.role}
              icon={<User weight="duotone" className="w-4 h-4" />}
            />
            <DetailField
              label={t("invitedBranch")}
              value={
                invitation.branch_id ? (
                  <Link
                    href={`/dashboard/branches/${invitation.branch_id}`}
                    className="text-teal-600 hover:underline flex items-center gap-1 dark:text-teal-400"
                  >
                    <GitBranch weight="duotone" className="w-4 h-4" />
                    {branchName || t("viewBranch")}
                  </Link>
                ) : (
                  <span className="text-stone-500 dark:text-stone-400 italic">{t("allBranches")}</span>
                )
              }
            />
            <DetailField
              label={t("usageCount")}
              value={`${invitation.uses_count} / ${invitation.max_uses}`}
              icon={<User weight="duotone" className="w-4 h-4" />}
            />
            <DetailField
              label={t("expirationDate")}
              value={
                formattedExpiresAt ? (
                  <span className={isExpired ? "text-rose-600 font-medium dark:text-rose-400" : undefined}>
                    {formattedExpiresAt}
                  </span>
                ) : (
                  <span className="text-stone-500 dark:text-stone-400 italic">{t("unlimited")}</span>
                )
              }
              icon={<Clock weight="duotone" className="w-4 h-4" />}
            />
            <DetailField
              label={t("sender")}
              value={
                invitation.invited_by ? (
                  <Link
                    href={`/dashboard/users/${invitation.invited_by}`}
                    className="text-teal-600 hover:underline dark:text-teal-400"
                  >
                    {inviterName || invitation.invited_by}
                  </Link>
                ) : (
                  <span className="text-stone-500 dark:text-stone-400 italic">{t("system")}</span>
                )
              }
            />
          </div>
        </DetailSection>

        <DetailSection
          title={t("tokenConnection")}
          icon={<Key weight="duotone" className="w-5 h-5" />}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2">
            <DetailField
              label="Token"
              value={
                <div className="flex items-center gap-2">
                  <code className="text-xs bg-stone-100 px-1.5 py-1 rounded break-all max-w-[280px] dark:bg-stone-700">
                    {invitation.token}
                  </code>
                </div>
              }
              colSpan={2}
              helpText={t("tokenHelp")}
            />
            <DetailField
              label={t("registrationLink")}
              value={
                <code className="text-xs bg-stone-50 border border-stone-200 px-2 py-1 rounded break-all max-w-[280px] dark:bg-stone-800/60 dark:border-stone-700">
                  {`${getSiteUrl()}/join/${invitation.token}`}
                </code>
              }
              colSpan={2}
            />
          </div>
        </DetailSection>

        <DetailSection
          title={t("systemInfo")}
          icon={<CalendarDots weight="duotone" className="w-5 h-5" />}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2">
            <DetailField
              label={t("createdAt")}
              value={formattedCreatedAt}
            />
            <DetailField
              label={t("invitationId")}
              value={<code className="text-xs bg-stone-100 px-1 py-0.5 rounded dark:bg-stone-700">{invitation.id}</code>}
              colSpan={2}
            />
          </div>
        </DetailSection>
      </div>
    </div>
  );
}
