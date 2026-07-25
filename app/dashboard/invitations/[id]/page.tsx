import { getDb } from "@/lib/db";
import { getProfile } from "@/utils/auth/queries";
import { redirect, notFound } from "next/navigation";
import {
  DetailHeader,
  DetailSection,
  DetailField,
  DetailBreadcrumb
} from "@/components/detail";
import { formatDateTime } from "@/utils/format";
import {Envelope, GitBranch, User, CalendarDots, Key, Clock} from "@phosphor-icons/react"
import Link from "next/link";
import { getTranslations } from "next-intl/server";

export default async function InvitationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const t = await getTranslations("invitations");
  const profile = await getProfile();
  if (!profile || profile.role !== "admin") {
    redirect("/dashboard");
  }

  const { id } = await params;
  const db = getDb();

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
  let inviterName = null;
  if (invitation.invited_by) {
    const { data: inviterProfile } = await db
      .from("profiles")
      .select("id")
      .eq("id", invitation.invited_by)
      .maybeSingle();
    if (inviterProfile) {
      inviterName = inviterProfile.id;
    }
  }

  const isExpired = invitation.expires_at && new Date(invitation.expires_at) < new Date();
  const isExhausted = invitation.uses_count >= invitation.max_uses;

  const breadcrumbItems = [
    { label: t("settings"), href: "/dashboard/settings" },
    { label: t("title"), href: "/dashboard/settings/invitations" },
    { label: t("detail") }
  ];

  const formattedCreatedAt = await formatDateTime(invitation.created_at);
  const formattedExpiresAt = invitation.expires_at
    ? await formatDateTime(invitation.expires_at)
    : null;

  const roleLabels: Record<string, string> = {
    admin: t("roleAdmin"),
    editor: t("editor"),
    member: t("member")
  };

  return (
    <div className="max-w-4xl mx-auto py-8 px-4 sm:px-6">
      <DetailBreadcrumb items={breadcrumbItems} />

      <DetailHeader
        title={t("detailTitle")}
        subtitle={invitation.email || t("noEmail")}
        backHref="/dashboard/settings/invitations"
        badge={
          <span
            className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${
              isExpired
                ? "bg-red-50 text-red-700 border-red-200"
                : isExhausted
                ? "bg-yellow-50 text-yellow-700 border-yellow-200"
                : "bg-green-50 text-green-700 border-green-200"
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
                  <Link weight="duotone"
                    href={`/dashboard/branches/${invitation.branch_id}`}
                    className="text-indigo-600 hover:underline flex items-center gap-1"
                  >
                    <GitBranch weight="duotone" className="w-4 h-4" />
                    {branchName || t("viewBranch")}
                  </Link>
                ) : (
                  <span className="text-stone-400 italic">{t("allBranches")}</span>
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
                  <span className={isExpired ? "text-red-600 font-medium" : undefined}>
                    {formattedExpiresAt}
                  </span>
                ) : (
                  <span className="text-stone-400 italic">{t("unlimited")}</span>
                )
              }
              icon={<Clock weight="duotone" className="w-4 h-4" />}
            />
            <DetailField
              label={t("sender")}
              value={
                invitation.invited_by ? (
                  <Link weight="duotone"
                    href={`/dashboard/users/${invitation.invited_by}`}
                    className="text-indigo-600 hover:underline"
                  >
                    {inviterName || invitation.invited_by}
                  </Link>
                ) : (
                  <span className="text-stone-400 italic">{t("system")}</span>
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
                  <code className="text-xs bg-stone-100 px-1.5 py-1 rounded break-all max-w-[280px]">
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
                <code className="text-xs bg-stone-50 border border-stone-200 px-2 py-1 rounded break-all max-w-[280px]">
                  {`${process.env.NEXT_PUBLIC_APP_URL || "https://giapha.app"}/join?token=${invitation.token}`}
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
              value={<code className="text-xs bg-stone-100 px-1 py-0.5 rounded">{invitation.id}</code>}
              colSpan={2}
            />
          </div>
        </DetailSection>
      </div>
    </div>
  );
}
