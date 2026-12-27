import { Solar } from "lunar-javascript";
import { ZHI_VI } from "@/lib/calendar/lunar";
import type { GioHoangDaoResult } from "./types";

/** The twelve spirits that rule the hours of a day; six of them are lucky. */
const SPIRITS: Record<string, string> = {
  青龙: "Thanh Long", 明堂: "Minh Đường", 天刑: "Thiên Hình", 朱雀: "Chu Tước",
  金匮: "Kim Quỹ", 天德: "Thiên Đức", 白虎: "Bạch Hổ", 玉堂: "Ngọc Đường",
  天牢: "Thiên Lao", 玄武: "Huyền Vũ", 司命: "Tư Mệnh", 勾陈: "Câu Trận",
};

interface LunarHour {
  getZhi(): string;
  getTianShen(): string;
  getTianShenType(): string;
}

export function tinhGioHoangDao(ngay: number, thang: number, nam: number): GioHoangDaoResult[] {
  const lunar = Solar.fromYmd(nam, thang, ngay).getLunar() as unknown as { getTimes(): LunarHour[] };
  // The library lists the late Tý hour (23h-24h) as a 13th entry.
  return lunar.getTimes().slice(0, 12).map((hour, index) => {
    const name = ZHI_VI[hour.getZhi()];
    return {
      gio: `${name} (${(index * 2 + 23) % 24}h-${index * 2 + 1}h)`,
      khung: name,
      sao: SPIRITS[hour.getTianShen()],
      loai: hour.getTianShenType() === "黄道" ? "Hoàng Đạo" : "Hắc Đạo",
    };
  });
}
