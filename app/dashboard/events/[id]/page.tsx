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
import { Calendar, User, GitBranch, MapPin, AlignLeft, Info } from "lucide-react";
import Link from "next/link";

export default async function CustomEventDetailPage({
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
    { label: "Sự kiện gia phả", href: "/dashboard/events" },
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
        subtitle="Sự kiện gia phả cá nhân"
        canEdit={canEdit}
        editHref={`/dashboard/events`}
        backHref="/dashboard/events"
      />

      <div className="space-y-6">
        <DetailSection
          title="Thông tin sự kiện"
          icon={<Info className="w-5 h-5" />}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2">
            <DetailField
              label="Tên sự kiện"
              value={event.name}
              icon={<Calendar className="w-4 h-4" />}
            />
            <DetailField
              label="Địa điểm tổ chức"
              value={event.location}
              icon={<MapPin className="w-4 h-4" />}
            />
            <DetailField
              label="Ngày Dương lịch"
              value={formattedEventDate}
              icon={<Calendar className="w-4 h-4" />}
            />
            <DetailField
              label="Ngày Âm lịch"
              value={formattedLunarDate}
              icon={<Calendar className="w-4 h-4" />}
              helpText={formattedLunarDate ? "Định dạng: Ngày/Tháng/Năm" : undefined}
            />
            <DetailField
              label="Thành viên liên quan"
              value={
                event.person_id ? (
                  <Link
                    href={`/dashboard/members/${event.person_id}`}
                    className="text-indigo-600 hover:underline flex items-center gap-1"
                  >
                    <User className="w-4 h-4" />
                    {personName || "Xem thành viên"}
                  </Link>
                ) : (
                  <span className="text-stone-400 italic">Chưa gắn với thành viên</span>
                )
              }
            />
            <DetailField
              label="Chi / Nhánh dòng họ"
              value={
                event.branch_id ? (
                  <Link
                    href={`/dashboard/branches/${event.branch_id}`}
                    className="text-indigo-600 hover:underline flex items-center gap-1"
                  >
                    <GitBranch className="w-4 h-4" />
                    {branchName || "Xem chi nhánh"}
                  </Link>
                ) : (
                  <span className="text-stone-400 italic">Chưa gắn với chi nhánh</span>
                )
              }
            />
            <DetailField
              label="Nội dung chi tiết"
              value={event.content}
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
              label="ID Sự kiện"
              value={<code className="text-xs bg-stone-100 px-1 py-0.5 rounded">{event.id}</code>}
            />
          </div>
        </DetailSection>
      </div>
    </div>
  );
}