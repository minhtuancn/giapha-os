import { getFamilyPermissions, getScopedDb } from "@/utils/auth/family-access";
import ReplyBar from "@/components/events/ReplyBar";
import { dayInVietnam, replyKey } from "@/lib/events/day";
import { repliesFor } from "@/lib/events/replies";
import { getReader } from "@/lib/feed/reader";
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
import {CalendarDots, User, GitBranch, MapPin, AlignLeft, Globe, Info, UsersThree} from "@phosphor-icons/react/ssr"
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
  const db = await getScopedDb();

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

  // Asked until the day is over.
  const reply = { subject: `event:${id}`, occursOn: dayInVietnam(event.event_date) };
  const summary = event.family_id && reply.occursOn >= dayInVietnam(new Date()) ? (await repliesFor(await getReader(profile.id, profile.role), event.family_id, [reply])).get(replyKey(reply.subject, reply.occursOn)) : undefined;
  const { canEdit } = await getFamilyPermissions(event.family_id);

  return (
    <div className="w-full max-w-4xl mx-auto py-8 px-4 sm:px-6">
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
                  : t("types.other")}
        canEdit={canEdit}
        editHref={`/dashboard/family-events`}
        backHref="/dashboard/family-events"
        badge={
          <span
            className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${
              event.is_public
                ? "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-900/30 dark:text-teal-300 dark:border-teal-800"
                : "bg-stone-50 text-stone-500 border-stone-200 dark:bg-stone-800/60 dark:text-stone-400 dark:border-stone-700"
            }`}
          >
            {event.is_public ? t("public") : t("private")}
          </span>
        }
      />

      <div className="space-y-6">
        {summary && (
          <DetailSection title={t("whoComes")} icon={<UsersThree weight="duotone" className="w-5 h-5" />}>
            <ReplyBar familyId={event.family_id} subject={reply.subject} occursOn={reply.occursOn} name={event.title} initial={summary} open className="p-4 sm:p-5" />
          </DetailSection>
        )}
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
                  <Link
                    href={`/dashboard/members/${event.organizer_person_id}`}
                    className="text-teal-600 hover:underline flex items-center gap-1 dark:text-teal-400"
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
                  <Link
                    href={`/dashboard/branches/${event.branch_id}`}
                    className="text-teal-600 hover:underline flex items-center gap-1 dark:text-teal-400"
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
              value={<code className="text-xs bg-stone-100 px-1 py-0.5 rounded dark:bg-stone-700">{event.id}</code>}
            />
            <DetailField
              label={t("creatorId")}
              value={event.created_by ? (
                <code className="text-xs bg-stone-100 px-1 py-0.5 rounded dark:bg-stone-700">{event.created_by}</code>
              ) : null}
            />
          </div>
        </DetailSection>
      </div>
    </div>
  );
}
