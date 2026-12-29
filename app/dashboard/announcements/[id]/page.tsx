import { getDb } from "@/lib/db";
import { getAccountNames } from "@/utils/accountNames";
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
import {PushPin, CalendarDots, AlignLeft, Info, User} from "@phosphor-icons/react/ssr"
import Link from "next/link";
import { getTranslations } from "next-intl/server";

export default async function AnnouncementDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const t = await getTranslations("announcementDetail");
  const profile = await getProfile();
  if (!profile) {
    redirect("/dashboard");
  }

  const settings = await getSystemSettings();

  const { id } = await params;
  const db = getDb();

  const { data: announcement, error } = await db
    .from("announcements")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !announcement) {
    notFound();
  }

  // Get creator name
  const creatorName = announcement.created_by
    ? (await getAccountNames([announcement.created_by])).get(announcement.created_by)
    : null;

  const isExpired = announcement.expires_at && new Date(announcement.expires_at) < new Date();

  const breadcrumbItems = [
    { label: t("home"), href: "/dashboard" },
    { label: t("breadcrumb") }
  ];

  const formattedCreatedAt = formatDateSync(announcement.created_at, settings);
  const formattedUpdatedAt = formatDateSync(announcement.updated_at, settings);
  const formattedExpiresAt = announcement.expires_at
    ? formatDateSync(announcement.expires_at, settings)
    : null;

  const canEdit = await getIsAdmin();

  return (
    <div className="w-full max-w-4xl mx-auto py-8 px-4 sm:px-6">
      <DetailBreadcrumb items={breadcrumbItems} />

      <DetailHeader
        title={announcement.title}
        subtitle={t("subtitle")}
        canEdit={canEdit}
        editHref={`/dashboard/settings`}
        backHref="/dashboard"
        badge={
          <div className="flex gap-2">
            {announcement.is_pinned && (
              <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800">
                <PushPin weight="duotone" className="w-3 h-3 fill-amber-500" />
                {t("pinned")}
              </span>
            )}
            {isExpired && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-medium border bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800">
                {t("expired")}
              </span>
            )}
          </div>
        }
      />

      <div className="space-y-6">
        <DetailSection
          title={t("contentInfo")}
          icon={<Info weight="duotone" className="w-5 h-5" />}
        >
          <div className="grid grid-cols-1">
            <DetailField
              label={t("title")}
              value={announcement.title}
              colSpan={2}
            />
            <DetailField
              label={t("content")}
              value={
                <div className="prose prose-sm max-w-none dark:prose-invert">
                  {announcement.content ? (
                    announcement.content.split("\n").map((para: string, idx: number) => (
                      <p key={idx} className="mb-2 last:mb-0">
                        {para}
                      </p>
                    ))
                  ) : (
                    <span className="text-stone-500 dark:text-stone-400 italic">{t("emptyContent")}</span>
                  )}
                </div>
              }
              icon={<AlignLeft weight="duotone" className="w-4 h-4" />}
              colSpan={2}
            />
          </div>
        </DetailSection>

        <DetailSection
          title={t("additionalInfo")}
          icon={<CalendarDots weight="duotone" className="w-5 h-5" />}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2">
            <DetailField
              label={t("author")}
              value={
                announcement.created_by ? (
                  <Link
                    href={`/dashboard/users/${announcement.created_by}`}
                    className="text-teal-600 hover:underline dark:text-teal-400"
                  >
                    {creatorName || announcement.created_by}
                  </Link>
                ) : (
                  <span className="text-stone-500 dark:text-stone-400 italic">{t("system")}</span>
                )
              }
              icon={<User weight="duotone" className="w-4 h-4" />}
            />
            <DetailField
              label={t("postedAt")}
              value={formattedCreatedAt}
              icon={<CalendarDots weight="duotone" className="w-4 h-4" />}
            />
            <DetailField
              label={t("expiresAt")}
              value={formattedExpiresAt}
              icon={<CalendarDots weight="duotone" className="w-4 h-4" />}
            />
            <DetailField
              label={t("updatedAt")}
              value={formattedUpdatedAt}
            />
          </div>
        </DetailSection>

        <DetailSection
          title={t("systemInfo")}
          icon={<CalendarDots weight="duotone" className="w-5 h-5" />}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2">
            <DetailField
              label={t("id")}
              value={<code className="text-xs bg-stone-100 px-1 py-0.5 rounded dark:bg-stone-700">{announcement.id}</code>}
              colSpan={2}
            />
          </div>
        </DetailSection>
      </div>
    </div>
  );
}
