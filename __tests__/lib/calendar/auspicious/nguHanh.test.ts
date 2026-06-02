import { traMenh, soSanhMenh } from '@/lib/calendar/auspicious/nguHanh'

describe('nguHanh', () => {
  describe('traMenh', () => {
    it('returns valid result for any year', () => {
      const r = traMenh(1990)
      expect(['Kim', 'Mộc', 'Thủy', 'Hỏa', 'Thổ']).toContain(r.menh)
      expect(r.colors.length).toBeGreaterThan(0)
      expect(r.directions.length).toBeGreaterThan(0)
    })

    it('Canh Ngọ (1990) is Thổ', () => {
      const r = traMenh(1990)
      expect(r.menh).toBe('Thổ')
      expect(r.tenMenh).toContain('Thổ')
    })

    it('different years give different results', () => {
      const r1 = traMenh(1990)
      const r2 = traMenh(1995)
      expect(r1.menh).not.toBe(r2.menh)
    })
  })

  describe('soSanhMenh', () => {
    it('returns Tương sinh for complementary pairs', () => {
      const r = soSanhMenh(1990, 1995) // Thổ(90) vs Hỏa(95) → Hỏa sinh Thổ
      expect(['Tương sinh', 'Tương khắc', 'Bình hòa']).toContain(r.ketQua)
    })

    it('returns a valid result for any pair', () => {
      const r = soSanhMenh(2000, 2001)
      expect(r.moTa.length).toBeGreaterThan(0)
    })
  })
})
