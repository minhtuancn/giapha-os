import { getLunarDate, getCanChiDay, getHoangDaoDay } from "@/utils/canChi";

const WEEKDAYS_VI = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];

export default function LunarCalendarBadge() {
  const now = new Date();
  const lunar = getLunarDate(now);
  const dayCanChi = getCanChiDay(now);
  const isHoangDao = getHoangDaoDay(now);

  const weekday = WEEKDAYS_VI[now.getDay()];
  const dd = String(now.getDate()).padStart(2, "0");
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const yyyy = now.getFullYear();

  return (
    <div className="bg-white border border-slate-200 shadow-sm rounded-xl px-5 py-3 flex items-center justify-center gap-3 text-sm font-medium text-slate-700 mx-auto max-w-2xl">
      <span className="flex items-center gap-1.5 shrink-0">
        <span className="text-lg">☀️</span>
        {weekday}, {dd}/{mm}/{yyyy}
      </span>
      <span className="text-slate-300 hidden sm:inline">|</span>
      <span className="flex items-center gap-1.5 shrink-0">
        <span className="text-lg">🌙</span>
        {lunar.day}/{lunar.month}{lunar.isLeap ? " nhuận" : ""} &middot; Năm {lunar.canChiYear}
      </span>
      <span className="text-slate-300 hidden sm:inline">|</span>
      <span className="flex items-center gap-1.5 shrink-0 text-blue-600">
        <span className="inline-flex items-center justify-center size-5 rounded bg-blue-100 text-xs font-bold">🔮</span>
        Ngày {dayCanChi} {isHoangDao ? "— Hoàng Đạo" : ""}
      </span>
    </div>
  );
}
