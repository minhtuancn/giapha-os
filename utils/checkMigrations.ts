import { getDb } from "@/lib/db";

export interface MigrationStatus {
  name: string;
  table: string;
  description: string;
  exists: boolean;
}

const migrations: Omit<MigrationStatus, "exists">[] = [
  {
    name: "Bảng Thành Viên",
    table: "persons",
    description: "Bảng chính lưu thông tin thành viên trong gia phả",
  },
  {
    name: "Bảng Quan Hệ",
    table: "relationships",
    description: "Quan hệ giữa các thành viên (cha/mẹ, vợ/chồng, anh/em…)",
  },
  {
    name: "Hồ Sơ Người Dùng",
    table: "profiles",
    description: "Thông tin tài khoản, vai trò admin/editor/member",
  },
  {
    name: "Thông Tin Riêng Tư",
    table: "person_details_private",
    description: "SĐT, nghề nghiệp, nơi ở (chỉ admin xem được)",
  },
  {
    name: "Sự Kiện",
    table: "custom_events",
    description: "Sự kiện tùy chỉnh của gia đình (giỗ, kỵ, lễ…)",
  },
  {
    name: "Audit Log",
    table: "audit_log",
    description: "Lịch sử chỉnh sửa dữ liệu (ai, khi nào, thay đổi gì)",
  },
  {
    name: "Cài Đặt Gia Đình",
    table: "family_settings",
    description: "Cài đặt chia sẻ công khai, token truy cập",
  },
];

export async function checkMigrationStatus(): Promise<MigrationStatus[]> {
  const db = getDb();

  const results = await Promise.all(
    migrations.map(async (migration) => {
      const { error } = await db
        .from(migration.table)
        .select("id")
        .limit(1)
        .execute();

      // error code '42P01' means "undefined_table" → table doesn't exist
      const exists = !error || !error.includes("42P01");

      return { ...migration, exists };
    }),
  );

  return results;
}
