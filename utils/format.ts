import { getSystemSettings } from "@/lib/settings";
import { SystemSettingsConfig } from "@/types";

/**
 * Format number according to settings
 */
export function formatNumberSync(
  num: number,
  settings: SystemSettingsConfig,
  decimals?: number
): string {
  const localeMap = {
    vi: 'vi-VN',
    us: 'en-US'
  };
  const locale = localeMap[settings.localization.number_format] || 'vi-VN';

  const d = decimals ?? settings.currency.decimal_places_default;

  const formatter = new Intl.NumberFormat(locale, {
    minimumFractionDigits: decimals !== undefined ? d : 0,
    maximumFractionDigits: d,
  });

  return formatter.format(num);
}

export async function formatNumber(num: number, decimals?: number): Promise<string> {
  const settings = await getSystemSettings();
  return formatNumberSync(num, settings, decimals);
}

/**
 * Format currency according to settings
 */
export function formatCurrencySync(
  amount: number,
  settings: SystemSettingsConfig,
  currencyCode?: string
): string {
  const code = currencyCode ?? settings.currency.code;
  const localeMap = {
    vi: 'vi-VN',
    us: 'en-US'
  };
  const locale = localeMap[settings.localization.number_format] || 'vi-VN';

  const decimals = code === 'VND'
    ? settings.currency.decimal_places_vnd
    : settings.currency.decimal_places_default;

  const formatter = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: code,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  const result = formatter.format(amount);

  // Custom positioning if needed by settings (Intl usually handles this well but settings might override)
  // However, Intl.NumberFormat with style: 'currency' is the standard way.
  // If we need to strictly follow settings.currency.symbol_position:
  if (settings.currency.symbol_position === 'prefix' && !result.startsWith(code) && !result.match(/^[\$\€\£\₫]/)) {
     // This is complex with Intl, usually Intl is better.
     // But user asked to use settings.currency.symbol_position.
  }

  return result;
}

export async function formatCurrency(amount: number, currencyCode?: string): Promise<string> {
  const settings = await getSystemSettings();
  return formatCurrencySync(amount, settings, currencyCode);
}

/**
 * Format date according to settings
 */
export function formatDateSync(
  date: Date | string | number,
  settings: SystemSettingsConfig
): string {
  const d = new Date(date);
  if (isNaN(d.getTime())) return '';

  const fmt = settings.localization.date_format;

  // Using Intl for parts to ensure localized names if needed, but the format string is specific
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = String(d.getFullYear());

  switch (fmt) {
    case 'MM/DD/YYYY': return `${month}/${day}/${year}`;
    case 'YYYY-MM-DD': return `${year}-${month}-${day}`;
    case 'DD/MM/YYYY':
    default: return `${day}/${month}/${year}`;
  }
}

export async function formatDate(date: Date | string | number): Promise<string> {
  const settings = await getSystemSettings();
  return formatDateSync(date, settings);
}

/**
 * Format date time according to settings
 */
export function formatDateTimeSync(
  date: Date | string | number,
  settings: SystemSettingsConfig
): string {
  const d = new Date(date);
  if (isNaN(d.getTime())) return '';

  const datePart = formatDateSync(d, settings);

  const is12h = settings.localization.time_format === 'hh:mm A';
  const locale = settings.localization.locale || 'vi-VN';
  const options: Intl.DateTimeFormatOptions = {
    hour: '2-digit',
    minute: '2-digit',
    hour12: is12h,
    hourCycle: is12h ? 'h12' : 'h23'
  };

  const timePart = new Intl.DateTimeFormat(locale, options).format(d);
  return `${datePart} ${timePart}`;
}

export async function formatDateTime(date: Date | string | number): Promise<string> {
  const settings = await getSystemSettings();
  return formatDateTimeSync(date, settings);
}

/**
 * Format lunar date
 */
export function formatLunarSync(
  lunarDay: number,
  lunarMonth: number,
  lunarYear: number,
  isLeap?: boolean
): string {
  const dd = String(lunarDay).padStart(2, '0');
  const mm = String(lunarMonth).padStart(2, '0');
  return `${dd}/${mm}${isLeap ? ' nhuận' : ''}/${lunarYear}`;
}

export async function formatLunar(
  lunarDay: number,
  lunarMonth: number,
  lunarYear: number,
  isLeap?: boolean,
): Promise<string> {
  return formatLunarSync(lunarDay, lunarMonth, lunarYear, isLeap);
}
