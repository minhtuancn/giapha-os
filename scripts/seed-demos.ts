import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding demo families...");

  // Generate an admin user ID for created_by (or we can use a fixed UUID)
  const systemUserId = "00000000-0000-0000-0000-000000000000";

  // Upsert dummy profile for system
  await prisma.profile.upsert({
    where: { id: systemUserId },
    update: {},
    create: {
      id: systemUserId,
      role: "admin",
      is_active: true,
      account_status: "active",
    }
  });

  const demos = [
    {
      name: "Gia phả Họ Nguyễn",
      slug: "demo-nguyen",
      description: "Dòng họ Nguyễn tại Bắc Ninh với 5 đời, có thông tin chi tiết về các chi nhánh và mộ phần.",
      is_demo: true,
      created_by: systemUserId,
      status: "active",
      kinship_region: "bac",
    },
    {
      name: "Gia phả Họ Trần",
      slug: "demo-tran",
      description: "Cây gia phả nhánh họ Trần tại Nam Định. Tập trung vào lưu trữ hình ảnh và sự kiện.",
      is_demo: true,
      created_by: systemUserId,
      status: "active",
      kinship_region: "bac",
    },
    {
      name: "Gia phả Họ Lê",
      slug: "demo-le",
      description: "Dòng họ Lê gốc Thanh Hóa. Mẫu gia phả tiêu chuẩn với nhiều mối quan hệ phức tạp.",
      is_demo: true,
      created_by: systemUserId,
      status: "active",
      kinship_region: "trung",
    }
  ];

  for (const demo of demos) {
    await prisma.family.upsert({
      where: { slug: demo.slug },
      update: {
        name: demo.name,
        description: demo.description,
        is_demo: true,
      },
      create: demo
    });
  }

  console.log("Demo families seeded.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
