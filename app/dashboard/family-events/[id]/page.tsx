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
import {CalendarDots, User, GitBranch, MapPin, AlignLeft, Globe, Info, UsersThree} from "@phosphor-icons/react"
import Link from "next/link";
import { getTranslations } from "next-intl/server";

export default async function FamilyEventDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const t = await getTranslations("familyEventDetail");
  const profile = await getProfile();
  if (!profile) {
    redirect("/dashboard");
  }

  const { id } = await params;
  const db = getDb();

  const { data: event, error } = await db
    .from("family_events")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !event) {
    notFound();
  }

  // Get organizer person name
  let organizerName = null;
  if (event.organizer_person_id) {
    const { data: organizer } = await db
      .from("persons")
      .select("full_name")
      .eq("id", event.organizer_person_id)
      .maybeSingle();
    if (organizer) {
      organizerName = organizer.full_name;
    }
  }

  // Get branch name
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

  // Get attendee count
  const { data: attendees } = await db
    .from("family_event_attendees")
    .select("person_id")
    .eq("event_id", id)
    .execute();

  const attendeeCount = attendees?.length || 0;

  const breadcrumbItems = [
    { label: t("breadcrumb"), href: "/dashboard/family-events" },
    { label: event.title }
  ];

  const settings = await getSystemSettings();
  const formattedEventDate = formatDateSync(event.event_date, settings);
  const formattedCreatedAt = formatDateSync(event.created_at, settings);
  const formattedUpdatedAt = formatDateSync(event.updated_at, settings);

  const canEdit = profile.role === "admin" || profile.role === "editor";

  return (
    <div className="max-w-4xl mx-auto py-8 px-4 sm:px-6">
      <DetailBreadcrumb items={breadcrumbItems} />

      <DetailHeader
        title={event.title}
        subtitle={event.event_type === "gio_ho"
          ? t("types.gioHo")
          : event.event_type === "wedding"
            ? t("types.wedding")
            : event.event_type === "funeral"
              ? t("types.funeral")
              : event.event_type === "reunion"
                ? t("types.reunion")
                : event.event_type === "ceremony"
                  ? t("types.ceremony")
                  : event.event_type === "other"
                    ? t("types.other")
                    : event.event_type}
        canEdit={canEdit}
        editHref={`/dashboard/family-events`}
        backHref="/dashboard/family-events"
        badge={
          <span
            className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${
              event.is_public
                ? "bg-blue-50 text-blue-700 border-blue-200"
                : "bg-stone-50 text-stone-500 border-stone-200"
            }`}
          >
            {event.is_public ? t("public") : t("private")}
          </span>
        }
      />

      <div className="space-y-6">
        <DetailSection
          title={t("eventInfo")}
          icon={<Info weight="duotone" className="w-5 h-5" />}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2">
            <DetailField
              label={t("eventDate")}
              value={formattedEventDate}
              icon={<CalendarDots weight="duotone" className="w-4 h-4" />}
            />
            <DetailField
              label={t("location")}
              value={event.location}
              icon={<MapPin weight="duotone" className="w-4 h-4" />}
            />
            <DetailField
              label={t("organizer")}
              value={
                event.organizer_person_id ? (
                  <Link weight="duotone"
                    href={`/dashboard/members/${event.organizer_person_id}`}
                    className="text-indigo-600 hover:underline flex items-center gap-1"
                  >
                    <User weight="duotone" className="w-4 h-4" />
                    {organizerName || t("viewMember")}
                  </Link>
                ) : null
              }
            />
            <DetailField
              label={t("attendeeCount")}
              value={attendeeCount > 0 ? t("attendeeCountValue", { count: attendeeCount }) : null}
              icon={<UsersThree weight="duotone" className="w-4 h-4" />}
            />
            <DetailField
              label={t("relatedBranch")}
              value={
                event.branch_id ? (
                  <Link weight="duotone"
                    href={`/dashboard/branches/${event.branch_id}`}
                    className="text-indigo-600 hover:underline flex items-center gap-1"
                  >
                    <GitBranch weight="duotone" className="w-4 h-4" />
                    {branchName || t("viewBranch")}
                  </Link>
                ) : null
              }
            />
            <DetailField
              label={t("scope")}
              value={event.is_public ? t("public") : t("internal")}
              icon={<Globe weight="duotone" className="w-4 h-4" />}
            />
            <DetailField
              label={t("details")}
              value={event.description}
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
              label={t("updatedAt")}
              value={formattedUpdatedAt}
            />
            <DetailField
              label={t("eventId")}
              value={<code className="text-xs bg-stone-100 px-1 py-0.5 rounded">{event.id}</code>}
            />
            <DetailField
              label={t("creatorId")}
              value={event.created_by ? (
                <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">{event.created_by}</code>
              ) : null}
            />
          </div>
        </DetailSection>
      </div>
    </div>
  );
}
