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
import { MapPin, User, GitBranch, Info, Calendar, Camera, Globe } from "lucide-react";
import Link from "next/link";

export default async function GraveDetailPage({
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

  const { data: grave, error } = await db
    .from("grave_records")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !grave) {
    notFound();
  }

  // Get person information
  const { data: person } = await db
    .from("persons")
    .select("full_name, branch_id")
    .eq("id", grave.person_id)
    .maybeSingle();

  // Get caretaker information
  let caretakerName = null;
  if (grave.caretaker_person_id) {
    const { data: caretaker } = await db
      .from("persons")
      .select("full_name")
      .eq("id", grave.caretaker_person_id)
      .maybeSingle();
    if (caretaker) caretakerName = caretaker.full_name;
  }

  // Get branch name
  let branchName = null;
  if (person?.branch_id) {
    const { data: branch } = await db
      .from("branches")
      .select("name")
      .eq("id", person.branch_id)
      .maybeSingle();
    if (branch) branchName = branch.name;
  }

  const breadcrumbItems = [
    { label: "Bản đồ mộ phần", href: "/dashboard/cemetery-map" },
    { label: person?.full_name || "Mộ phần" }
  ];

  const settings = await getSystemSettings();
  const formattedCreatedAt = formatDateSync(grave.created_at, settings);
  const formattedUpdatedAt = formatDateSync(grave.updated_at, settings);

  const statusLabels: Record<string, string> = {
    has_grave: "Đã có mộ",
    no_grave: "Chưa có mộ",
    grave_moved: "Đã di dời",
    cremated_urn: "Lưu giữ tro cốt",
    unknown: "Chưa rõ"
  };

  const burialTypeLabels: Record<string, string> = {
    burial: "Hung táng / Chôn cất",
    cremation: "Hoả táng",
    cremation_urn: "Cải táng / Sang cát",
    sea_burial: "Thuỷ táng",
    other: "Khác"
  };

  const canEdit = profile.role === "admin" || profile.role === "editor";

  return (
    <div className="max-w-4xl mx-auto py-8 px-4 sm:px-6">
      <DetailBreadcrumb items={breadcrumbItems} />

      <DetailHeader
        title={person?.full_name ? `Mộ phần: ${person.full_name}` : "Thông tin mộ phần"}
        subtitle={grave.cemetery_name || "Vị trí chưa xác định"}
        canEdit={canEdit}
        editHref={`/dashboard/members/${grave.person_id}/grave`}
        backHref="/dashboard/cemetery-map"
        badge={
          <span
            className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${
              grave.grave_status === "has_grave"
                ? "bg-stone-50 text-stone-700 border-stone-200"
                : "bg-stone-50 text-stone-500 border-stone-100"
            }`}
          >
            {statusLabels[grave.grave_status] || grave.grave_status}
          </span>
        }
      />

      <div className="space-y-6">
        <DetailSection
          title="Vị trí & Quy cách"
          icon={<MapPin className="w-5 h-5" />}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2">
            <DetailField
              label="Nghĩa trang / Khu mộ"
              value={grave.cemetery_name}
              icon={<MapPin className="w-4 h-4" />}
            />
            <DetailField
              label="Địa chỉ chi tiết"
              value={grave.cemetery_address}
            />
            <DetailField
              label="Quy cách chôn cất"
              value={burialTypeLabels[grave.burial_type] || grave.burial_type}
            />
            <DetailField
              label="Loại mộ / Kiểu dáng"
              value={grave.grave_type}
            />
            <DetailField
              label="Toạ độ GPS (Lat, Lng)"
              value={
                grave.gps_lat && grave.gps_lng
                  ? `${grave.gps_lat}, ${grave.gps_lng}`
                  : null
              }
              icon={<Globe className="w-4 h-4" />}
            />
            <DetailField
              label="Chuẩn bị trước (Sinh phần)"
              value={grave.is_prepared ? "Có" : "Không"}
            />
          </div>
        </DetailSection>

        <DetailSection
          title="Thông tin quản lý & Tưởng niệm"
          icon={<Info className="w-5 h-5" />}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2">
            <DetailField
              label="Thành viên"
              value={
                <Link
                  href={`/dashboard/members/${grave.person_id}`}
                  className="text-indigo-600 hover:underline flex items-center gap-1"
                >
                  <User className="w-4 h-4" />
                  {person?.full_name || "Xem thành viên"}
                </Link>
              }
            />
            <DetailField
              label="Chi / Nhánh"
              value={branchName}
              icon={<GitBranch className="w-4 h-4" />}
            />
            <DetailField
              label="Người chăm sóc"
              value={
                grave.caretaker_person_id ? (
                  <Link
                    href={`/dashboard/members/${grave.caretaker_person_id}`}
                    className="text-indigo-600 hover:underline"
                  >
                    {caretakerName || "Xem người chăm sóc"}
                  </Link>
                ) : null
              }
            />
            <DetailField
              label="Công khai tưởng niệm"
              value={grave.public_memorial ? "Công khai" : "Nội bộ"}
            />
            <DetailField
              label="Lời minh chí (Epitaph)"
              value={grave.epitaph}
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
              label="ID Bản ghi"
              value={<code className="text-xs bg-stone-100 px-1 py-0.5 rounded">{grave.id}</code>}
              colSpan={2}
            />
          </div>
        </DetailSection>
      </div>
    </div>
  );
}