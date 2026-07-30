import { Solar, Lunar } from 'lunar-javascript';

const WEEK_VN = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];

const TRUC_VN: Record<string, string> = {
  "建": "Kiến",
  "除": "Trừ",
  "满": "Mãn",
  "平": "Bình",
  "定": "Định",
  "执": "Chấp",
  "破": "Phá",
  "危": "Nguy",
  "成": "Thành",
  "收": "Thu",
  "开": "Khai",
  "闭": "Bế"
};

// Simplified translation mapping (for typical GanZhi combinations)
const CAN_CHI_MAP: Record<string, string> = {
  // Can
  "甲": "Giáp", "乙": "Ất", "丙": "Bính", "丁": "Đinh", "戊": "Mậu",
  "己": "Kỷ", "庚": "Canh", "辛": "Tân", "壬": "Nhâm", "癸": "Quý",
  // Chi
  "子": "Tý", "丑": "Sửu", "寅": "Dần", "卯": "Mão", "辰": "Thìn", "巳": "Tỵ",
  "午": "Ngọ", "未": "Mùi", "申": "Thân", "酉": "Dậu", "戌": "Tuất", "亥": "Hợi"
};

function translateCanChi(zh: string): string {
  if (!zh) return zh;
  let vn = "";
  for (const char of zh) {
    vn += (CAN_CHI_MAP[char] || char) + " ";
  }
  return vn.trim();
}

export function getDayInfo(date: Date) {
  const solar = Solar.fromDate(date);
  const lunar = Lunar.fromDate(date);

  const canChiDay = translateCanChi(lunar.getDayInGanZhi());
  const canChiMonth = translateCanChi(lunar.getMonthInGanZhi());
  const canChiYear = translateCanChi(lunar.getYearInGanZhi());
  
  const zhiDay = lunar.getZhiXing(); // 建, 除, 满...

  return {
    solar: {
      day: solar.getDay(),
      month: solar.getMonth(),
      year: solar.getYear(),
      weekDay: WEEK_VN[solar.getWeek()]
    },
    lunar: {
      day: lunar.getDay(),
      month: lunar.getMonth(),
      year: lunar.getYear(),
      isLeap: lunar.getMonth() < 0
    },
    canChi: {
      day: canChiDay,
      month: canChiMonth,
      year: canChiYear
    },
    truc: TRUC_VN[zhiDay] || zhiDay
  };
}
