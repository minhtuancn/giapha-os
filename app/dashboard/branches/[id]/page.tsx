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
import { GitBranch, Calendar, User, Info, Settings } from "lucide-react";
import Link from "next/link";

export default async function BranchDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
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
    { label: "Cài đặt", href: "/dashboard/settings" },
    { label: "Chi nhánh", href: "/dashboard/settings/branches" },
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
        subtitle={branch.description || "Chưa có mô tả"}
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
            {branch.icon || "Biểu tượng chưa đặt"}
          </span>
        }
        actions={
          <Link
            href={`/dashboard/settings/branches/${branch.id}/bot`}
            className="inline-flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-stone-700 bg-white border border-stone-300 rounded-md hover:bg-stone-50 transition-colors"
          >
            <Settings className="w-4 h-4" />
            <span className="hidden sm:inline">Cấu hình Bot</span>
          </Link>
        }
      />

      <div className="space-y-6">
        <DetailSection
          title="Thông tin chung"
          icon={<Info className="w-5 h-5" />}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2">
            <DetailField
              label="Tên chi/nhánh"
              value={branch.name}
              icon={<GitBranch className="w-4 h-4" />}
            />
            <DetailField
              label="Trưởng chi/nhánh"
              value={rootPersonName ? (
                <Link
                  href={`/dashboard/members/${branch.root_person_id}`}
                  className="text-indigo-600 hover:underline"
                >
                  {rootPersonName}
                </Link>
              ) : null}
              icon={<User className="w-4 h-4" />}
            />
            <DetailField
              label="Mô tả"
              value={branch.description}
              colSpan={2}
            />
            <DetailField
              label="Màu sắc (Color)"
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
              label="Biểu tượng (Icon)"
              value={branch.icon}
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