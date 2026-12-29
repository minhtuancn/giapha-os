import { getTranslations } from "next-intl/server";
import { getFamilyPermissions, getScopedDb } from "@/utils/auth/family-access";
import { getProfile } from "@/utils/auth/queries";
import { redirect, notFound } from "next/navigation";
import {
  DetailHeader,
  DetailSection,
  DetailField,
  DetailBreadcrumb
} from "@/components/detail";
import { getSystemSettings } from "@/lib/settings";
import { formatDateSync } from "@/utils/format";
import {UsersThree, Globe, Info, CalendarDots, Tag, User, Shield} from "@phosphor-icons/react/ssr"
import Link from "next/link";

export default async function FamilyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const t = await getTranslations("familyDetail");
  const profile = await getProfile();
  if (!profile) {
    redirect("/dashboard");
  }

  const { id } = await params;
  const { canView, isAdmin } = await getFamilyPermissions(id);
  if (!canView) {
    notFound();
  }
  const db = await getScopedDb();

  const { data: family, error } = await db
    .from("families")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !family) {
    notFound();
  }

  // Get members
  const { data: members } = await db
    .from("family_members")
    .select("*")
    .eq("family_id", id)
    .execute();

  const memberCount = members?.length || 0;

  // Get creator name
  let creatorName = null;
  if (family.created_by) {
    const { data: creator } = await db
      .from("profiles")
      .select("id")
      .eq("id", family.created_by)
      .maybeSingle();
    if (creator) {
      creatorName = creator.id;
    }
  }

  const breadcrumbItems = [
    { label: t("myFamilies"), href: "/dashboard/families" },
    { label: family.name }
  ];

  const settings = await getSystemSettings();
  const formattedCreatedAt = formatDateSync(family.created_at, settings);
  const formattedUpdatedAt = formatDateSync(family.updated_at, settings);

  const statusLabels: Record<string, string> = {
    active: t("statusActive"),
    inactive: t("statusInactive"),
    archived: t("statusArchived")
  };

  const regionLabels: Record<string, string> = {
    bac: t("regionNorth"),
    trung: t("regionCentral"),
    nam: t("regionSouth")
  };

  const canEdit = isAdmin;

  return (
    <div className="w-full max-w-4xl mx-auto py-8 px-4 sm:px-6">
      <DetailBreadcrumb items={breadcrumbItems} />

      <DetailHeader
        title={family.name}
        subtitle={family.slug ? `slug: ${family.slug}` : undefined}
        canEdit={canEdit}
        editHref={`/dashboard/families/edit?id=${id}`}
        backHref="/dashboard/families"
        badge={
          <div className="flex gap-2">
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                family.is_public
                  ? "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-900/30 dark:text-teal-300 dark:border-teal-800"
                  : "bg-stone-50 text-stone-500 border-stone-200 dark:bg-stone-800/60 dark:text-stone-400 dark:border-stone-700"
              }`}
            >
              {family.is_public ? t("public") : t("private")}
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                family.status === "active"
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800"
                  : family.status === "inactive"
                  ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800"
                  : "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800"
              }`}
            >
              {statusLabels[family.status] || family.status}
            </span>
            {family.is_template && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-medium border bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-900/30 dark:text-purple-300 dark:border-purple-800">
                {t("template")}
              </span>
            )}
          </div>
        }
      />

      <div className="space-y-6">
        <DetailSection
          title={t("familySection")}
          icon={<Info weight="duotone" className="w-5 h-5" />}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2">
            <DetailField
              label={t("name")}
              value={family.name}
              icon={<UsersThree weight="duotone" className="w-4 h-4" />}
            />
            <DetailField
              label="Slug URL"
              value={<code className="text-xs bg-stone-100 px-1 py-0.5 rounded dark:bg-stone-700">{family.slug}</code>}
              icon={<Tag weight="duotone" className="w-4 h-4" />}
            />
            <DetailField
              label={t("description")}
              value={family.description}
              colSpan={2}
            />
            <DetailField
              label={t("region")}
              value={regionLabels[family.kinship_region] || family.kinship_region}
            />
            <DetailField
              label={t("members")}
              value={t("memberCount", { count: memberCount })}
              icon={<UsersThree weight="duotone" className="w-4 h-4" />}
            />
            <DetailField
              label={t("status")}
              value={statusLabels[family.status] || family.status}
              icon={<Shield weight="duotone" className="w-4 h-4" />}
            />
            <DetailField
              label={t("visibility")}
              value={family.is_public ? t("publicHint") : t("privateHint")}
              icon={<Globe weight="duotone" className="w-4 h-4" />}
            />
          </div>
        </DetailSection>

        <DetailSection
          title={t("systemSection")}
          icon={<CalendarDots weight="duotone" className="w-5 h-5" />}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2">
            <DetailField
              label={t("createdBy")}
              value={
                family.created_by ? (
                  <Link
                    href={`/dashboard/users/${family.created_by}`}
                    className="text-teal-600 hover:underline dark:text-teal-400"
                  >
                    {creatorName || family.created_by}
                  </Link>
                ) : null
              }
              icon={<User weight="duotone" className="w-4 h-4" />}
            />
            <DetailField
              label={t("createdAt")}
              value={formattedCreatedAt}
            />
            <DetailField
              label={t("updatedAt")}
              value={formattedUpdatedAt}
            />
            <DetailField
              label={t("familyId")}
              value={<code className="text-xs bg-stone-100 px-1 py-0.5 rounded dark:bg-stone-700">{family.id}</code>}
              colSpan={2}
            />
          </div>
        </DetailSection>
      </div>
    </div>
  );
}