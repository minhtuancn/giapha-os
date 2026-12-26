import { Solar, Lunar } from "lunar-javascript";
import type { LunarDate, SolarDate } from "@/types";

const GAN_VI: Record<string, string> = {
  甲: "Giáp", 乙: "Ất",  丙: "Bính", 丁: "Đinh",
  戊: "Mậu",  己: "Kỷ",  庚: "Canh", 辛: "Tân",
  壬: "Nhâm", 癸: "Quý",
};

export const ZHI_VI: Record<string, string> = {
  子: "Tý",  丑: "Sửu", 寅: "Dần", 卯: "Mão",
  辰: "Thìn", 巳: "Tỵ", 午: "Ngọ", 未: "Mùi",
  申: "Thân", 酉: "Dậu", 戌: "Tuất", 亥: "Hợi",
};

function ganZhiToVietnamese(ganZhi: string): string {
  if (!ganZhi || ganZhi.length < 2) return ganZhi;
  const gan = GAN_VI[ganZhi[0]] ?? ganZhi[0];
  const zhi = ZHI_VI[ganZhi[1]] ?? ganZhi[1];
  return `${gan} ${zhi}`;
}

export function solarToLunar(solar: SolarDate): LunarDate {
  const solarObj = Solar.fromYmd(solar.year, solar.month, solar.day);
  const lunarObj = solarObj.getLunar();

  const rawMonth = lunarObj.getMonth();
  const isLeapMonth = rawMonth < 0;
  const month = Math.abs(rawMonth);

  return {
    year: lunarObj.getYear(),
    month,
    day: lunarObj.getDay(),
    isLeapMonth,
    ganZhiYear: ganZhiToVietnamese(lunarObj.getYearInGanZhi()),
    ganZhiMonth: ganZhiToVietnamese(lunarObj.getMonthInGanZhi()),
    ganZhiDay: ganZhiToVietnamese(lunarObj.getDayInGanZhi()),
  };
}

export function lunarToSolar(
  lunar: Omit<LunarDate, "ganZhiYear" | "ganZhiMonth" | "ganZhiDay">,
): SolarDate {
  const lunarMonth = lunar.isLeapMonth ? -lunar.month : lunar.month;
  const lunarObj = Lunar.fromYmd(lunar.year, lunarMonth, lunar.day);
  const solarObj = lunarObj.getSolar();
  return {
    year: solarObj.getYear(),
    month: solarObj.getMonth(),
    day: solarObj.getDay(),
  };
}

export function getAnniversarySolarDate(
  lunarMonth: number,
  lunarDay: number,
  targetSolarYear: number,
): SolarDate {
  const janFirst = Solar.fromYmd(targetSolarYear, 1, 1);
  const startLunarYear = janFirst.getLunar().getYear();

  for (let offset = 0; offset <= 2; offset++) {
    try {
      const lunarObj = Lunar.fromYmd(startLunarYear + offset, lunarMonth, lunarDay);
      const solarObj = lunarObj.getSolar();
      const candidate: SolarDate = {
        year: solarObj.getYear(),
        month: solarObj.getMonth(),
        day: solarObj.getDay(),
      };
      if (candidate.year === targetSolarYear) return candidate;
      if (candidate.year > targetSolarYear) break;
    } catch {
      // try next lunar year
    }
  }

  const lunarObj = Lunar.fromYmd(targetSolarYear, lunarMonth, lunarDay);
  const solarObj = lunarObj.getSolar();
  return {
    year: solarObj.getYear(),
    month: solarObj.getMonth(),
    day: solarObj.getDay(),
  };
}

export function formatLunarDisplay(lunar: LunarDate): string {
  const day = lunar.day.toString().padStart(2, "0");
  const month = lunar.month.toString();
  const leapLabel = lunar.isLeapMonth ? " nhuận" : "";

  return [
    `${day}/${month}${leapLabel} âm lịch`,
    `Năm ${lunar.ganZhiYear}`,
    `Tháng ${lunar.ganZhiMonth}`,
    `Ngày ${lunar.ganZhiDay}`,
  ].join(" · ");
}

const TRUC_VN: Record<string, string> = {
  "建": "Kiến", "除": "Trừ", "满": "Mãn", "平": "Bình", "定": "Định", "执": "Chấp",
  "破": "Phá", "危": "Nguy", "成": "Thành", "收": "Thu", "开": "Khai", "闭": "Bế"
};

const WEEK_VN = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];

export function getDayInfo(date: Date) {
  const solar = Solar.fromDate(date);
  const lunar = (solar as unknown as { getLunar: () => Lunar }).getLunar();

  const dayGanZhi = lunar.getDayInGanZhi();
  const monthGanZhi = lunar.getMonthInGanZhi();
  const yearGanZhi = lunar.getYearInGanZhi();

  const zhiDay = (lunar as unknown as { getZhiXing: () => string }).getZhiXing();

  return {
    solar: {
      day: solar.getDay(),
      month: solar.getMonth(),
      year: solar.getYear(),
      weekDay: WEEK_VN[solar.getWeek()]
    },
    lunar: {
      day: lunar.getDay(),
      month: Math.abs(lunar.getMonth()),
      year: lunar.getYear(),
      isLeap: lunar.getMonth() < 0
    },
    canChi: {
      day: `${GAN_VI[dayGanZhi.substring(0,1)] || ""} ${ZHI_VI[dayGanZhi.substring(1,2)] || ""}`.trim(),
      month: `${GAN_VI[monthGanZhi.substring(0,1)] || ""} ${ZHI_VI[monthGanZhi.substring(1,2)] || ""}`.trim(),
      year: `${GAN_VI[yearGanZhi.substring(0,1)] || ""} ${ZHI_VI[yearGanZhi.substring(1,2)] || ""}`.trim()
    },
    truc: TRUC_VN[zhiDay] || zhiDay
  };
}
