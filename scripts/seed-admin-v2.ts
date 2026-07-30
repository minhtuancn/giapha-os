import { PrismaClient } from "@prisma/client";
import * as vietnamData from "vietnam-address-data";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding Vietnam admin divisions v2 (34 provinces + wards)...");

  // 1. Seed Provinces (34)
  console.log("Seeding provinces...");
  for (const province of vietnamData.provinces) {
    const id = parseInt(province.id, 10);
    await prisma.province.upsert({
      where: { id },
      update: {
        name: province.name,
        code: province.id,
      },
      create: {
        id,
        name: province.name,
        code: province.id,
      },
    });
    console.log(`  Province ${id}: ${province.name}`);
  }

  // 2. Seed Wards (wards)
  console.log("Seeding wards...");
  let wardCount = 0;
  for (const ward of vietnamData.wards) {
    const wardId = parseInt(ward.id, 10);
    const provinceId = parseInt(ward.provinceId, 10);
    const type = deriveWardType(ward.name);
    
    await prisma.ward.upsert({
      where: { id: wardId },
      update: {
        provinceId,
        name: ward.name,
        code: ward.id,
        type: type,
      },
      create: {
        id: wardId,
        provinceId,
        name: ward.name,
        code: ward.id,
        type,
      },
    });
    wardCount++;
    if (wardCount % 500 === 0) {
      console.log(`  Seeded ${wardCount} wards...`);
    }
  }
  
  console.log(`Done! Seeded ${vietnamData.provinces.length} provinces and ${wardCount} wards.`);
  
  // Verify counts
  const provinceCount = await prisma.province.count();
  const dbWardCount = await prisma.ward.count();
  console.log(`Verified: ${provinceCount} provinces, ${dbWardCount} wards in DB.`);
}

function deriveWardType(name: string): string {
  if (name.startsWith("Phường ")) return "phuong";
  if (name.startsWith("Xã ")) return "xa";
  if (name.startsWith("Thị trấn ")) return "thi_tran";
  if (name.startsWith("Phường")) return "phuong";
  if (name.startsWith("Xã")) return "xa";
  if (name.startsWith("Thị trấn")) return "thi_tran";
  return "xa"; // default fallback
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });