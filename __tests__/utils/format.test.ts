import { formatDate, formatNumber, formatCurrency, formatLunar, formatDateTime, formatNumberSync } from '../../utils/format';
import { DEFAULT_SYSTEM_SETTINGS } from '@/types';

// Mock settings (default VN settings)
jest.mock('@/lib/settings', () => ({
  getSystemSettings: jest.fn().mockResolvedValue({
    localization: { locale: 'vi', date_format: 'DD/MM/YYYY', time_format: 'HH:mm', number_format: 'vi' },
    currency: { code: 'VND', decimal_places_vnd: 0, decimal_places_default: 2, symbol_position: 'suffix' },
    calendar: { default_view: 'both_primary_solar', lunar_enabled: true, lunar_region: 'VN' },
  }),
}));

describe('formatNumber', () => {
  it('formats with vi locale (dot thousand, comma decimal)', async () => {
    // vi-VN Intl.NumberFormat uses non-breaking spaces or dots depending on environment
    // We check the decimal separator primarily
    const result = await formatNumber(1234567.89);
    expect(result).toContain(',');
  });

  it('handles zero', async () => {
    expect(await formatNumber(0)).toBe('0');
  });

  it('works synchronously with provided settings', () => {
    const result = formatNumberSync(1234.56, DEFAULT_SYSTEM_SETTINGS);
    expect(result).toContain(',');
  });
});

describe('formatCurrency', () => {
  it('formats VND with 0 decimal places', async () => {
    const result = await formatCurrency(100000);
    expect(result).toMatch(/100\.000\s?₫/);
  });

  it('formats USD', async () => {
    const result = await formatCurrency(1234.56, 'USD');
    // In vi-VN locale, USD might be formatted as "1.234,56 $"
    expect(result).toContain('1.234,56');
  });
});

describe('formatDate', () => {
  it('formats date as DD/MM/YYYY', async () => {
    const d = new Date('2026-06-04T00:00:00');
    expect(await formatDate(d)).toBe('04/06/2026');
  });
});

describe('formatDateTime', () => {
  it('includes time', async () => {
    const d = new Date('2026-06-04T14:30:00');
    const result = await formatDateTime(d);
    expect(result).toMatch(/14:30/);
  });
});
