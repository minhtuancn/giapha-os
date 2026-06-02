import { tinhQuanHe, TAM_HOP, LUC_HOP, LUC_XUNG } from '@/lib/calendar/auspicious/tuoiHop'

describe('tuoiHop', () => {
  describe('Tam hợp', () => {
    it('Thân-Tý-Thìn (1-5-9)', () => {
      const r = tinhQuanHe(1, 5)
      expect(r.some(r => r.loai === 'Tam hợp')).toBe(true)
    })
    it('Dần-Ngọ-Tuất (3-7-11)', () => {
      expect(tinhQuanHe(3, 11).some(r => r.loai === 'Tam hợp')).toBe(true)
    })
    it('not tam hop should not return it', () => {
      expect(tinhQuanHe(1, 2).some(r => r.loai === 'Tam hợp')).toBe(false)
    })
  })

  describe('Lục xung', () => {
    it('Tý-Ngọ (1-7)', () => {
      expect(tinhQuanHe(1, 7).some(r => r.loai === 'Lục xung')).toBe(true)
    })
    it('Dần-Thân (3-9)', () => {
      expect(tinhQuanHe(3, 9).some(r => r.loai === 'Lục xung')).toBe(true)
    })
  })

  describe('Bình thường', () => {
    it('returns Bình thường for unrelated pairs', () => {
      const r = tinhQuanHe(5, 10)
      expect(r.some(r => r.loai === 'Bình thường')).toBe(false)
      // Thìn(5) and Dậu(10) are Lục hợp, not bình thường
      const r2 = tinhQuanHe(5, 4)
      expect(r2.some(r => r.loai === 'Bình thường')).toBe(true)
    })
  })

  describe('Lục hợp', () => {
    it('Thìn-Dậu (5-10)', () => {
      expect(tinhQuanHe(5, 10).some(r => r.loai === 'Lục hợp')).toBe(true)
    })
  })
})
