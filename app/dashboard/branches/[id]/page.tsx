import { getDb } from "@/lib/db";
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
import {GitBranch, CalendarDots, User, Info, Gear} from "@phosphor-icons/react"
import Link from "next/link";
import { getTranslations } from "next-intl/server";

export default async function BranchDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const t = await getTranslations("branches");
  const profile = await getProfile();
  if (!profile || (profile.role !== "admin" && profile.role !== "editor")) {
    redirect("/dashboard");
  }

  const { id } = await params;
  const db = getDb();

  const { data: branch, error } = await db
    .from("branches")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !branch) {
    notFound();
  }

  let rootPersonName = null;
  if (branch.root_person_id) {
    const { data: rootPerson } = await db
      .from("persons")
      .select("full_name")
      .eq("id", branch.root_person_id)
      .maybeSingle();
    if (rootPerson) {
      rootPersonName = rootPerson.full_name;
    }
  }

  const breadcrumbItems = [
    { label: t("settings"), href: "/dashboard/settings" },
    { label: t("title"), href: "/dashboard/settings/branches" },
    { label: branch.name }
  ];

  const settings = await getSystemSettings();
  const formattedCreatedAt = formatDateSync(branch.created_at, settings);
  const formattedUpdatedAt = formatDateSync(branch.updated_at, settings);

  return (
    <div className="max-w-4xl mx-auto py-8 px-4 sm:px-6">
      <DetailBreadcrumb items={breadcrumbItems} />

      <DetailHeader
        title={branch.name}
        subtitle={branch.description || t("noDescription")}
        canEdit={profile.role === "admin"}
        editHref={`/dashboard/settings/branches`}
        backHref="/dashboard/settings/branches"
        badge={
          <span
            className="px-2.5 py-0.5 rounded-full text-xs font-medium border"
            style={{
              backgroundColor: `${branch.color}15`,
              color: branch.color,
              borderColor: `${branch.color}30`
            }}
          >
            {branch.icon || t("noIcon")}
          </span>
        }
        actions={
          <Link weight="duotone"
            href={`/dashboard/settings/branches/${branch.id}/bot`}
            className="inline-flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-stone-700 bg-white border border-stone-300 rounded-md hover:bg-stone-50 transition-colors"
          >
            <Gear weight="duotone" className="w-4 h-4" />
            <span className="hidden sm:inline">{t("configureBot")}</span>
          </Link>
        }
      />

      <div className="space-y-6">
        <DetailSection
          title={t("generalInfo")}
          icon={<Info weight="duotone" className="w-5 h-5" />}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2">
            <DetailField
              label={t("name")}
              value={branch.name}
              icon={<GitBranch weight="duotone" className="w-4 h-4" />}
            />
            <DetailField
              label={t("leader")}
              value={rootPersonName ? (
                <Link weight="duotone"
                  href={`/dashboard/members/${branch.root_person_id}`}
                  className="text-indigo-600 hover:underline"
                >
                  {rootPersonName}
                </Link>
              ) : null}
              icon={<User weight="duotone" className="w-4 h-4" />}
            />
            <DetailField
              label={t("descriptionLabel")}
              value={branch.description}
              colSpan={2}
            />
            <DetailField
              label={t("color")}
              value={
                <div className="flex items-center gap-2">
                  <div
                    className="w-4 h-4 rounded-full border border-stone-200"
                    style={{ backgroundColor: branch.color }}
                  />
                  <span>{branch.color}</span>
                </div>
              }
            />
            <DetailField
              label={t("icon")}
              value={branch.icon}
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
              label={t("updatedAt")}
              value={formattedUpdatedAt}
            />
            <DetailField
              label="ID"
              value={<code className="text-xs bg-stone-100 px-1 py-0.5 rounded">{branch.id}</code>}
              colSpan={2}
            />
          </div>
        </DetailSection>
      </div>
    </div>
  );
}
