import { getSystemSettings } from "@/lib/settings";

function getNumberSeparators(format: 'vi' | 'us'): [string, string] {
  return format === 'vi' ? ['.', ','] : [',', '.'];
}

export async function formatNumber(num: number, decimals?: number): Promise<string> {
  const settings = await getSystemSettings();
  const fmt = settings.localization.number_format as 'vi' | 'us';
  const [thousandSep, decimalSep] = getNumberSeparators(fmt);
  const d = decimals ?? settings.currency.decimal_places_default;
  const fixed = num.toFixed(d);
  const [intPart, decPart] = fixed.split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, thousandSep);

  // Clean up trailing zeros if d > 0 and decPart exists
  let result = decPart ? `${formattedInt}${decimalSep}${decPart}` : formattedInt;
  if (decimals === undefined && d > 0 && result.includes(decimalSep)) {
      result = result.replace(/0+$/, '').replace(new RegExp(`\\${decimalSep}$`), '');
  }

  return result;
}

export async function formatCurrency(amount: number, currencyCode?: string): Promise<string> {
  const settings = await getSystemSettings();
  const code = currencyCode ?? settings.currency.code;
  const decimals = code === 'VND' ? settings.currency.decimal_places_vnd : settings.currency.decimal_places_default;
  const formatted = await formatNumber(amount, decimals);
  if (code === 'VND') {
    return `${formatted} ₫`;
  }
  return `$ ${formatted}`;
}

export async function formatDate(date: Date | string | number): Promise<string> {
  const settings = await getSystemSettings();
  const fmt = settings.localization.date_format;
  const d = new Date(date);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = String(d.getFullYear());
  switch (fmt) {
    case 'MM/DD/YYYY': return `${mm}/${dd}/${yyyy}`;
    case 'YYYY-MM-DD': return `${yyyy}-${mm}-${dd}`;
    default: return `${dd}/${mm}/${yyyy}`;
  }
}

export async function formatDateTime(date: Date | string | number): Promise<string> {
  const settings = await getSystemSettings();
  const d = new Date(date);
  const datePart = await formatDate(d);
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  if (settings.localization.time_format === 'hh:mm A') {
    const ampm = d.getHours() >= 12 ? 'PM' : 'AM';
    const h12 = d.getHours() % 12 || 12;
    return `${datePart} ${String(h12).padStart(2, '0')}:${min} ${ampm}`;
  }
  return `${datePart} ${hh}:${min}`;
}

export async function formatLunar(
  lunarDay: number,
  lunarMonth: number,
  lunarYear: number,
  isLeap?: boolean,
): Promise<string> {
  return `${String(lunarDay).padStart(2, '0')}/${String(lunarMonth).padStart(2, '0')}${isLeap ? ' nhuận' : ''}/${lunarYear}`;
}