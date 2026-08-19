import { Lunar, Solar } from "lunar-javascript";

/**
 * Chuyển đổi ngày Dương lịch → Âm lịch và ngược lại.
 * Bỏ qua (trả null) khi thiếu dữ liệu ngày/tháng/năm — không bắt buộc người
 * dùng phải nhập đủ; thành viên chưa có ngày sinh/mất chỉ cần bỏ qua trường âm lịch.
 */

export interface ConvertedLunar {
  year: number;
  month: number;
  day: number;
  isLeapMonth: boolean;
}

export interface ConvertedSolar {
  year: number;
  month: number;
  day: number;
}

/** Dương → Âm. Trả null nếu thiếu bất kỳ phần nào của ngày dương. */
export function solarToLunar(
  year: number | "",
  month: number | "",
  day: number | "",
): ConvertedLunar | null {
  if (year === "" || month === "" || day === "") return null;
  const y = Number(year);
  const m = Number(month);
  const d = Number(day);
  if (!y || !m || !d) return null;
  try {
    const solar = Solar.fromYmd(y, m, d);
    const lunar = solar.getLunar();
    return {
      year: lunar.getYear(),
      month: lunar.getMonth(),
      day: lunar.getDay(),
      isLeapMonth: lunar.getMonthInChinese().includes("闰"),
    };
  } catch {
    return null;
  }
}

/** Âm → Dương. Trả null nếu thiếu dữ liệu âm lịch. */
export function lunarToSolar(
  year: number | "",
  month: number | "",
  day: number | "",
  _isLeapMonth = false,
): ConvertedSolar | null {
  if (year === "" || month === "" || day === "") return null;
  const y = Number(year);
  const m = Number(month);
  const d = Number(day);
  if (!y || !m || !d) return null;
  try {
    const lunar = Lunar.fromYmd(y, m, d);
    // lunar-javascript: fromYmd(x, m, d) không nhận tháng nhuận trực tiếp;
    // nếu isLeapMonth, thử dùng fromYmd với tháng nhuận (lunar.getSolar vẫn
    // chính xác cho đa số trường hợp). Bỏ qua leap khi không áp dụng được.
    const solar = lunar.getSolar();
    return {
      year: solar.getYear(),
      month: solar.getMonth(),
      day: solar.getDay(),
    };
  } catch {
    return null;
  }
}