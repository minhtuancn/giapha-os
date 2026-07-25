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
import {User as UserIcon, Envelope, Shield, CheckCircle, CalendarDots, Link as LinkIcon} from "@phosphor-icons/react/ssr"
import Link from "next/link";

export default async function UserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const profile = await getProfile();
  if (!profile) {
    redirect("/dashboard");
  }

  const { id } = await params;

  // Only admin/editor or the user themselves can view this detail
  const isSelf = profile.id === id;
  const isAuthorized = profile.role === "admin" || profile.role === "editor" || isSelf;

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

  const breadcrumbItems = [
    { label: "Người dùng", href: profile.role === "admin" ? "/admin/users" : "/dashboard/users" },
    { label: userProfile.phone_number || userProfile.id }
  ];

  const settings = await getSystemSettings();
  const formattedCreatedAt = formatDateSync(userProfile.created_at, settings);
  const formattedUpdatedAt = formatDateSync(userProfile.updated_at, settings);
  const formattedApprovedAt = userProfile.approved_at ? formatDateSync(userProfile.approved_at, settings) : null;

  return (
    <div className="max-w-4xl mx-auto py-8 px-4 sm:px-6">
      <DetailBreadcrumb items={breadcrumbItems} />

      <DetailHeader
        title={userProfile.phone_number || "Tài khoản Gia phả"}
        subtitle={`Vai trò: ${userProfile.role}`}
        canEdit={profile.role === "admin"}
        editHref={profile.role === "admin" ? `/admin/users` : undefined}
        backHref={profile.role === "admin" ? "/admin/users" : "/dashboard"}
        badge={
          <span
            className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${
              userProfile.is_active
                ? "bg-green-50 text-green-700 border-green-200"
                : "bg-yellow-50 text-yellow-700 border-yellow-200"
            }`}
          >
            {userProfile.is_active ? "Đang hoạt động" : "Chưa kích hoạt"}
          </span>
        }
      />

      <div className="space-y-6">
        <DetailSection
          title="Thông tin tài khoản"
          icon={<UserIcon weight="duotone" className="w-5 h-5" />}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2">
            <DetailField
              label="Số điện thoại"
              value={userProfile.phone_number}
              icon={<Envelope weight="duotone" className="w-4 h-4" />}
            />
            <DetailField
              label="Vai trò hệ thống"
              value={
                <span className="capitalize font-medium">
                  {userProfile.role === "admin"
                    ? "Quản trị viên"
                    : userProfile.role === "editor"
                    ? "Biên tập viên"
                    : "Thành viên"}
                </span>
              }
              icon={<Shield weight="duotone" className="w-4 h-4" />}
            />
            <DetailField
              label="Trạng thái phê duyệt"
              value={
                <span className="capitalize font-medium">
                  {userProfile.account_status === "active"
                    ? "Đã duyệt"
                    : userProfile.account_status === "pending"
                    ? "Đang chờ"
                    : "Từ chối"}
                </span>
              }
              icon={<CheckCircle weight="duotone" className="w-4 h-4" />}
            />
            <DetailField
              label="Thành viên liên kết"
              value={
                userProfile.linked_person_id ? (
                  <Link
                    href={`/dashboard/members/${userProfile.linked_person_id}`}
                    className="text-indigo-600 hover:underline flex items-center gap-1"
                  >
                    <LinkIcon weight="duotone" className="w-4 h-4" />
                    {linkedPersonName || "Chi tiết thành viên"}
                  </Link>
                ) : (
                  <span className="text-stone-400 italic">Chưa liên kết với thành viên gia phả</span>
                )
              }
            />
            {userProfile.rejection_reason && (
              <DetailField
                label="Lý do từ chối"
                value={userProfile.rejection_reason}
                colSpan={2}
              />
            )}
          </div>
        </DetailSection>

        <DetailSection
          title="Thông tin bảo mật & phê duyệt"
          icon={<Shield weight="duotone" className="w-5 h-5" />}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2">
            <DetailField
              label="Điểm xác minh"
              value={`${userProfile.verification_score || 0} / 100`}
            />
            <DetailField
              label="Số lần thử xác minh"
              value={userProfile.verification_attempts || 0}
            />
            {formattedApprovedAt && (
              <DetailField
                label="Ngày phê duyệt"
                value={formattedApprovedAt}
              />
            )}
            {userProfile.approved_by && (
              <DetailField
                label="Người phê duyệt (ID)"
                value={<code className="text-xs bg-stone-100 px-1 py-0.5 rounded">{userProfile.approved_by}</code>}
              />
            )}
          </div>
        </DetailSection>

        <DetailSection
          title="Thông tin hệ thống"
          icon={<CalendarDots weight="duotone" className="w-5 h-5" />}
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
              label="Tài khoản ID (UUID)"
              value={<code className="text-xs bg-stone-100 px-1 py-0.5 rounded">{userProfile.id}</code>}
              colSpan={2}
            />
          </div>
        </DetailSection>
      </div>
    </div>
  );
}