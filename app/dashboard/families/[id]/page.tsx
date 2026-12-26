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
    { label: "Gia phả của tôi", href: "/dashboard/families" },
    { label: family.name }
  ];

  const settings = await getSystemSettings();
  const formattedCreatedAt = formatDateSync(family.created_at, settings);
  const formattedUpdatedAt = formatDateSync(family.updated_at, settings);

  const statusLabels: Record<string, string> = {
    active: "Đang hoạt động",
    inactive: "Ngừng hoạt động",
    archived: "Đã lưu trữ"
  };

  const regionLabels: Record<string, string> = {
    bac: "Bắc Bộ",
    trung: "Trung Bộ",
    nam: "Nam Bộ"
  };

  const canEdit = isAdmin;

  return (
    <div className="w-full max-w-4xl mx-auto py-8 px-4 sm:px-6">
      <DetailBreadcrumb items={breadcrumbItems} />

      <DetailHeader
        title={family.name}
        subtitle={family.slug ? `slug: ${family.slug}` : undefined}
        canEdit={canEdit}
        editHref={`/f/${family.slug}/settings`}
        backHref="/dashboard/families"
        badge={
          <div className="flex gap-2">
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                family.is_public
                  ? "bg-blue-50 text-blue-700 border-blue-200"
                  : "bg-stone-50 text-stone-500 border-stone-200"
              }`}
            >
              {family.is_public ? "Công khai" : "Nội bộ"}
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                family.status === "active"
                  ? "bg-green-50 text-green-700 border-green-200"
                  : family.status === "inactive"
                  ? "bg-yellow-50 text-yellow-700 border-yellow-200"
                  : "bg-red-50 text-red-700 border-red-200"
              }`}
            >
              {statusLabels[family.status] || family.status}
            </span>
            {family.is_template && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-medium border bg-purple-50 text-purple-700 border-purple-200">
                Mẫu
              </span>
            )}
          </div>
        }
      />

      <div className="space-y-6">
        <DetailSection
          title="Thông tin dòng họ"
          icon={<Info weight="duotone" className="w-5 h-5" />}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2">
            <DetailField
              label="Tên dòng họ"
              value={family.name}
              icon={<UsersThree weight="duotone" className="w-4 h-4" />}
            />
            <DetailField
              label="Slug URL"
              value={<code className="text-xs bg-stone-100 px-1 py-0.5 rounded">{family.slug}</code>}
              icon={<Tag weight="duotone" className="w-4 h-4" />}
            />
            <DetailField
              label="Mô tả"
              value={family.description}
              colSpan={2}
            />
            <DetailField
              label="Vùng miền (thân tộc)"
              value={regionLabels[family.kinship_region] || family.kinship_region}
            />
            <DetailField
              label="Số thành viên"
              value={`${memberCount} người`}
              icon={<UsersThree weight="duotone" className="w-4 h-4" />}
            />
            <DetailField
              label="Trạng thái"
              value={statusLabels[family.status] || family.status}
              icon={<Shield weight="duotone" className="w-4 h-4" />}
            />
            <DetailField
              label="Phạm vi"
              value={family.is_public ? "Công khai - ai cũng có thể xem" : "Nội bộ - chỉ thành viên mới xem được"}
              icon={<Globe weight="duotone" className="w-4 h-4" />}
            />
          </div>
        </DetailSection>

        <DetailSection
          title="Thông tin hệ thống"
          icon={<CalendarDots weight="duotone" className="w-5 h-5" />}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2">
            <DetailField
              label="Người tạo"
              value={
                family.created_by ? (
                  <Link
                    href={`/dashboard/users/${family.created_by}`}
                    className="text-indigo-600 hover:underline"
                  >
                    {creatorName || family.created_by}
                  </Link>
                ) : null
              }
              icon={<User weight="duotone" className="w-4 h-4" />}
            />
            <DetailField
              label="Ngày tạo"
              value={formattedCreatedAt}
            />
            <DetailField
              label="Cập nhật lần cuối"
              value={formattedUpdatedAt}
            />
            <DetailField
              label="ID Dòng họ"
              value={<code className="text-xs bg-stone-100 px-1 py-0.5 rounded">{family.id}</code>}
              colSpan={2}
            />
          </div>
        </DetailSection>
      </div>
    </div>
  );
}