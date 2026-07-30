import { getDayInfo } from "./lunar";

const TRUC_RULES: Record<string, { good: string[], bad: string[] }> = {
  "Kiến": { good: ["Xuất hành", "Khai trương", "Cầu tài"], bad: ["Động thổ", "Mai táng", "Xây dựng"] },
  "Trừ": { good: ["Dọn dẹp", "Tế tự", "Giải trừ"], bad: ["Cưới hỏi", "Khai trương", "Xuất hành"] },
  "Mãn": { good: ["Khai trương", "Cầu tài", "Cưới hỏi"], bad: ["Mai táng", "Tố tụng", "Chữa bệnh"] },
  "Bình": { good: ["Sửa đường", "Trang trí", "Cầu phúc"], bad: ["Tranh chấp", "Kiện tụng"] },
  "Định": { good: ["Cưới hỏi", "Động thổ", "Giao dịch"], bad: ["Kiện tụng", "Tố tụng"] },
  "Chấp": { good: ["Bắt giữ", "Tế tự", "Lập khế ước"], bad: ["Xuất tiền", "Khai trương", "Dời nhà"] },
  "Phá": { good: ["Phá dỡ nhà", "Chữa bệnh", "Giải oan"], bad: ["Mọi việc quan trọng", "Cưới hỏi", "Động thổ"] },
  "Nguy": { good: ["Bắt cá", "Thờ cúng", "Kết mạng"], bad: ["Leo trèo", "Đi thuyền", "Mạo hiểm"] },
  "Thành": { good: ["Cưới hỏi", "Khai trương", "Ký kết", "Nhậm chức"], bad: ["Kiện tụng", "Tranh chấp"] },
  "Thu": { good: ["Thu hoạch", "Cất giữ", "Cầu tài"], bad: ["An táng", "Xuất hành", "Chữa bệnh"] },
  "Khai": { good: ["Cưới hỏi", "Khai trương", "Động thổ", "Ký kết"], bad: ["Mai táng", "Đào giếng"] },
  "Bế": { good: ["Lấp hang", "Xây tường", "Vá víu"], bad: ["Chữa bệnh", "Khai trương", "Xuất hành"] }
};

export function getActivities(date: Date) {
  const info = getDayInfo(date);
  const rules = TRUC_RULES[info.truc] || { good: [], bad: [] };
  
  return {
    ...info,
    isGoodDay: ["Thành", "Khai", "Định", "Kiến"].includes(info.truc),
    isBadDay: ["Phá", "Nguy", "Bế", "Thất", "Bại"].includes(info.truc),
    goodActivities: rules.good,
    badActivities: rules.bad
  };
}
