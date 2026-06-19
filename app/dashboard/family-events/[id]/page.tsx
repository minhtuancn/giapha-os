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
import { Calendar, User, GitBranch, MapPin, AlignLeft, Globe, Info, Users } from "lucide-react";
import Link from "next/link";

export default async function FamilyEventDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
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

  const eventTypeLabels: Record<string, string> = {
    gio_ho: "Giỗ họ",
    wedding: "Đám cưới",
    funeral: "Tang lễ",
    reunion: "Họp họ",
    ceremony: "Lễ nghi",
    other: "Khác"
  };

  const breadcrumbItems = [
    { label: "Sự kiện họ tộc", href: "/dashboard/family-events" },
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
        subtitle={eventTypeLabels[event.event_type] || event.event_type}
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
            {event.is_public ? "Công khai" : "Riêng tư"}
          </span>
        }
      />

      <div className="space-y-6">
        <DetailSection
          title="Thông tin sự kiện"
          icon={<Info className="w-5 h-5" />}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2">
            <DetailField
              label="Ngày diễn ra"
              value={formattedEventDate}
              icon={<Calendar className="w-4 h-4" />}
            />
            <DetailField
              label="Địa điểm"
              value={event.location}
              icon={<MapPin className="w-4 h-4" />}
            />
            <DetailField
              label="Người phụ trách"
              value={
                event.organizer_person_id ? (
                  <Link
                    href={`/dashboard/members/${event.organizer_person_id}`}
                    className="text-indigo-600 hover:underline flex items-center gap-1"
                  >
                    <User className="w-4 h-4" />
                    {organizerName || "Xem thành viên"}
                  </Link>
                ) : null
              }
            />
            <DetailField
              label="Số người tham gia"
              value={attendeeCount > 0 ? `${attendeeCount} người` : null}
              icon={<Users className="w-4 h-4" />}
            />
            <DetailField
              label="Chi / Nhánh liên quan"
              value={
                event.branch_id ? (
                  <Link
                    href={`/dashboard/branches/${event.branch_id}`}
                    className="text-indigo-600 hover:underline flex items-center gap-1"
                  >
                    <GitBranch className="w-4 h-4" />
                    {branchName || "Xem chi nhánh"}
                  </Link>
                ) : null
              }
            />
            <DetailField
              label="Phạm vi"
              value={event.is_public ? "Công khai" : "Nội bộ"}
              icon={<Globe className="w-4 h-4" />}
            />
            <DetailField
              label="Mô tả chi tiết"
              value={event.description}
              icon={<AlignLeft className="w-4 h-4" />}
              colSpan={2}
            />
          </div>
        </DetailSection>

        <DetailSection
          title="Thông tin hệ thống"
          icon={<Calendar className="w-5 h-5" />}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2">
            <DetailField
              label="Ngày tạo"
              value={formattedCreatedAt}
            />
            <DetailField
              label="Cập nhật lần cuối"
              value={formattedUpdatedAt}
            />
            <DetailField
              label="ID Sự kiện"
              value={<code className="text-xs bg-stone-100 px-1 py-0.5 rounded">{event.id}</code>}
            />
            <DetailField
              label="ID Người tạo"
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