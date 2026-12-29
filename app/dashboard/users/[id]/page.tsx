import { getTranslations } from "next-intl/server";
import { getDb } from "@/lib/db";
import { getIsAdmin, getProfile } from "@/utils/auth/queries";
import { redirect, notFound } from "next/navigation";
import {
  DetailHeader,
  DetailSection,
  DetailField,
  DetailBreadcrumb
} from "@/components/detail";
import { getSystemSettings } from "@/lib/settings";
import { formatDateSync } from "@/utils/format";
import {User as UserIcon, Envelope, Shield, CheckCircle, CalendarDots, Link as LinkIcon} from "@phosphor-icons/react/ssr"
import Link from "next/link";

export default async function UserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const t = await getTranslations("userDetail");
  const profile = await getProfile();
  if (!profile) {
    redirect("/dashboard");
  }

  const { id } = await params;

  // Only platform admins or the user themselves can view this detail
  const isSelf = profile.id === id;
  const isAdmin = await getIsAdmin();
  const isAuthorized = isAdmin || isSelf;

  if (!isAuthorized) {
    redirect("/dashboard");
  }

  const db = getDb();

  // Get user profile
  const { data: userProfile, error } = await db
    .from("profiles")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !userProfile) {
    notFound();
  }

  // Get linked person name if exists
  let linkedPersonName = null;
  if (userProfile.linked_person_id) {
    const { data: person } = await db
      .from("persons")
      .select("full_name")
      .eq("id", userProfile.linked_person_id)
      .maybeSingle();
    if (person) {
      linkedPersonName = person.full_name;
    }
  }

  const roleLabel =
    userProfile.role === "super_admin"
      ? "Super Admin"
      : userProfile.role === "admin"
        ? t("roleAdmin")
        : userProfile.role === "editor"
          ? t("roleEditor")
          : t("roleMember");

  const breadcrumbItems = [
    { label: t("users"), href: isAdmin ? "/dashboard/users" : undefined },
    { label: userProfile.phone_number || userProfile.id }
  ];

  const settings = await getSystemSettings();
  const formattedCreatedAt = formatDateSync(userProfile.created_at, settings);
  const formattedUpdatedAt = formatDateSync(userProfile.updated_at, settings);
  const formattedApprovedAt = userProfile.approved_at ? formatDateSync(userProfile.approved_at, settings) : null;

  return (
    <div className="w-full max-w-4xl mx-auto py-8 px-4 sm:px-6">
      <DetailBreadcrumb items={breadcrumbItems} />

      <DetailHeader
        title={userProfile.phone_number || t("account")}
        subtitle={t("roleLine", { role: roleLabel })}
        canEdit={isAdmin}
        editHref={isAdmin ? "/dashboard/users" : undefined}
        backHref={isAdmin ? "/dashboard/users" : "/dashboard"}
        badge={
          <span
            className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${
              userProfile.is_active
                ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800"
                : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800"
            }`}
          >
            {userProfile.is_active ? t("active") : t("inactive")}
          </span>
        }
      />

      <div className="space-y-6">
        <DetailSection
          title={t("accountSection")}
          icon={<UserIcon weight="duotone" className="w-5 h-5" />}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2">
            <DetailField
              label={t("phone")}
              value={userProfile.phone_number}
              icon={<Envelope weight="duotone" className="w-4 h-4" />}
            />
            <DetailField
              label={t("systemRole")}
              value={
                <span className="capitalize font-medium">
                  {roleLabel}
                </span>
              }
              icon={<Shield weight="duotone" className="w-4 h-4" />}
            />
            <DetailField
              label={t("approvalStatus")}
              value={
                <span className="capitalize font-medium">
                  {userProfile.account_status === "active"
                    ? t("approved")
                    : userProfile.account_status === "pending"
                    ? t("pending")
                    : t("rejected")}
                </span>
              }
              icon={<CheckCircle weight="duotone" className="w-4 h-4" />}
            />
            <DetailField
              label={t("linkedMember")}
              value={
                userProfile.linked_person_id ? (
                  <Link
                    href={`/dashboard/members/${userProfile.linked_person_id}`}
                    className="text-teal-600 hover:underline flex items-center gap-1 dark:text-teal-400"
                  >
                    <LinkIcon weight="duotone" className="w-4 h-4" />
                    {linkedPersonName || t("memberDetails")}
                  </Link>
                ) : (
                  <span className="text-stone-500 dark:text-stone-400 italic">{t("notLinked")}</span>
                )
              }
            />
            {userProfile.rejection_reason && (
              <DetailField
                label={t("rejectionReason")}
                value={userProfile.rejection_reason}
                colSpan={2}
              />
            )}
          </div>
        </DetailSection>

        <DetailSection
          title={t("securitySection")}
          icon={<Shield weight="duotone" className="w-5 h-5" />}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2">
            <DetailField
              label={t("verificationScore")}
              value={`${userProfile.verification_score || 0} / 100`}
            />
            <DetailField
              label={t("verificationAttempts")}
              value={userProfile.verification_attempts || 0}
            />
            {formattedApprovedAt && (
              <DetailField
                label={t("approvedAt")}
                value={formattedApprovedAt}
              />
            )}
            {userProfile.approved_by && (
              <DetailField
                label={t("approvedBy")}
                value={<code className="text-xs bg-stone-100 px-1 py-0.5 rounded dark:bg-stone-700">{userProfile.approved_by}</code>}
              />
            )}
          </div>
        </DetailSection>

        <DetailSection
          title={t("systemSection")}
          icon={<CalendarDots weight="duotone" className="w-5 h-5" />}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2">
            <DetailField
              label={t("createdAt")}
              value={formattedCreatedAt}
            />
            <DetailField
              label={t("updatedAt")}
              value={formattedUpdatedAt}
            />
            <DetailField
              label={t("accountId")}
              value={<code className="text-xs bg-stone-100 px-1 py-0.5 rounded dark:bg-stone-700">{userProfile.id}</code>}
              colSpan={2}
            />
          </div>
        </DetailSection>
      </div>
    </div>
  );
}