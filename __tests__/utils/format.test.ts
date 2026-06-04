import { formatDate, formatNumber, formatCurrency, formatLunar, formatDateTime } from '../../utils/format';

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
    expect(await formatNumber(1234567.89)).toBe('1.234.567,89');
  });
  it('handles zero', async () => {
    expect(await formatNumber(0)).toBe('0');
  });
});

describe('formatCurrency', () => {
  it('formats VND with 0 decimal places', async () => {
    expect(await formatCurrency(100000)).toBe('100.000 ₫');
  });
  it('formats USD with 2 decimal places', async () => {
    expect(await formatCurrency(1234.56, 'USD')).toBe('$ 1.234,56');
  });
});

describe('formatDate', () => {
  it('formats date as DD/MM/YYYY', async () => {
    const d = new Date('2026-06-04T00:00:00');
    expect(await formatDate(d)).toBe('04/06/2026');
  });
});

describe('formatDateTime', () => {
  it('includes time in HH:mm format', async () => {
    const d = new Date('2026-06-04T14:30:00');
    expect(await formatDateTime(d)).toContain('14:30');
  });
});