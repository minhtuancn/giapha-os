import * as lunarNamespace from "lunar-javascript";

type SolarModule = typeof import("lunar-javascript").Solar;
const Solar = ((lunarNamespace as { Solar?: SolarModule }).Solar ??
  (lunarNamespace as { default?: { Solar?: SolarModule } }).default?.Solar) as SolarModule;

/**
 * The first day of Thanh Minh, when families visit their graves. It is a solar
 * term, on 4 or 5 April, and not a fixed day of a lunar month.
 */
export function thanhMinh(year: number): Date {
  const terms = Solar.fromYmd(year, 4, 10).getLunar().getJieQiTable();
  const day = terms["清明"];
  return new Date(day.getYear(), day.getMonth() - 1, day.getDay());
}

/** The coming Thanh Minh, today included. */
export function nextThanhMinh(from: Date): Date {
  const today = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const thisYear = thanhMinh(today.getFullYear());
  return thisYear >= today ? thisYear : thanhMinh(today.getFullYear() + 1);
}
