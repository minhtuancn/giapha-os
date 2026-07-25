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
import { formatDateSync, formatLunarSync } from "@/utils/format";
import {CalendarDots, User, GitBranch, MapPin, AlignLeft, Info} from "@phosphor-icons/react"
import Link from "next/link";
import { getTranslations } from "next-intl/server";

export default async function CustomEventDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const t = await getTranslations("eventDetail");
  const profile = await getProfile();
  if (!profile) {
    redirect("/dashboard");
  }

  const { id } = await params;
  const db = getDb();

  const { data: event, error } = await db
    .from("custom_events")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !event) {
    notFound();
  }

  // Get associated person if exists
  let personName = null;
  if (event.person_id) {
    const { data: person } = await db
      .from("persons")
      .select("full_name")
      .eq("id", event.person_id)
      .maybeSingle();
    if (person) {
      personName = person.full_name;
    }
  }

  // Get associated branch if exists
  let branchName = null;
  if (event.branch_id) {
    const { data: branch } = await db
      .from("branches")
      .select("name")
      .eq("id", event.branch_id)
      .maybeSingle();
    if (branch) {
      branchName = branch.name;
    }
  }

  const breadcrumbItems = [
    { label: t("breadcrumb"), href: "/dashboard/events" },
    { label: event.name }
  ];

  const settings = await getSystemSettings();

  const formattedEventDate = event.event_date ? formatDateSync(event.event_date, settings) : null;
  const formattedLunarDate = (event.lunar_day && event.lunar_month)
    ? formatLunarSync(event.lunar_day, event.lunar_month, event.event_date ? new Date(event.event_date).getFullYear() : new Date().getFullYear())
    : null;
  const formattedCreatedAt = formatDateSync(event.created_at, settings);

  const canEdit = profile.role === "admin" || profile.role === "editor";

  return (
    <div className="max-w-4xl mx-auto py-8 px-4 sm:px-6">
      <DetailBreadcrumb items={breadcrumbItems} />

      <DetailHeader
        title={event.name}
        subtitle={t("subtitle")}
        canEdit={canEdit}
        editHref={`/dashboard/events`}
        backHref="/dashboard/events"
      />

      <div className="space-y-6">
        <DetailSection
          title={t("eventInfo")}
          icon={<Info weight="duotone" className="w-5 h-5" />}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2">
            <DetailField
              label={t("name")}
              value={event.name}
              icon={<CalendarDots weight="duotone" className="w-4 h-4" />}
            />
            <DetailField
              label={t("location")}
              value={event.location}
              icon={<MapPin weight="duotone" className="w-4 h-4" />}
            />
            <DetailField
              label={t("solarDate")}
              value={formattedEventDate}
              icon={<CalendarDots weight="duotone" className="w-4 h-4" />}
            />
            <DetailField
              label={t("lunarDate")}
              value={formattedLunarDate}
              icon={<CalendarDots weight="duotone" className="w-4 h-4" />}
              helpText={formattedLunarDate ? t("lunarFormat") : undefined}
            />
            <DetailField
              label={t("relatedPerson")}
              value={
                event.person_id ? (
                  <Link weight="duotone"
                    href={`/dashboard/members/${event.person_id}`}
                    className="text-indigo-600 hover:underline flex items-center gap-1"
                  >
                    <User weight="duotone" className="w-4 h-4" />
                    {personName || t("viewMember")}
                  </Link>
                ) : (
                  <span className="text-stone-400 italic">{t("unassignedPerson")}</span>
                )
              }
            />
            <DetailField
              label={t("branch")}
              value={
                event.branch_id ? (
                  <Link weight="duotone"
                    href={`/dashboard/branches/${event.branch_id}`}
                    className="text-indigo-600 hover:underline flex items-center gap-1"
                  >
                    <GitBranch weight="duotone" className="w-4 h-4" />
                    {branchName || t("viewBranch")}
                  </Link>
                ) : (
                  <span className="text-stone-400 italic">{t("unassignedBranch")}</span>
                )
              }
            />
            <DetailField
              label={t("details")}
              value={event.content}
              icon={<AlignLeft weight="duotone" className="w-4 h-4" />}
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
              label={t("id")}
              value={<code className="text-xs bg-stone-100 px-1 py-0.5 rounded">{event.id}</code>}
            />
          </div>
        </DetailSection>
      </div>
    </div>
  );
}
