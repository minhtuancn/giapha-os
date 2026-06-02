import { timSon24, get24Sons, degreeToDirection } from '@/lib/fengshui/laBan'

describe('laBan', () => {
  describe('timSon24', () => {
    it('0° = Tý (Bắc)', () => {
      const r = timSon24(0)
      expect(r.son).toBe('Tý')
      expect(r.huongChinh).toBe('Bắc')
    })
    it('90° = Mão (Đông)', () => {
      const r = timSon24(90)
      expect(r.son).toBe('Mão')
      expect(r.huongChinh).toBe('Đông')
    })
    it('180° = Ngọ (Nam)', () => {
      const r = timSon24(180)
      expect(r.son).toBe('Ngọ')
    })
    it('270° = Dậu (Tây)', () => {
      const r = timSon24(270)
      expect(r.son).toBe('Dậu')
    })
    it('handles wrap-around (350° = Nhâm)', () => {
      const r = timSon24(350)
      expect(r.huongChinh).toBe('Bắc')
    })
    it('45° = Cấn (Đông Bắc)', () => {
      const r = timSon24(45)
      expect(r.son).toBe('Cấn')
    })
  })

  describe('get24Sons', () => {
    it('returns 24 sơn', () => {
      expect(get24Sons()).toHaveLength(24)
    })
  })

  describe('degreeToDirection', () => {
    it('returns correct direction', () => {
      expect(degreeToDirection(135)).toBe('Đông Nam')
      expect(degreeToDirection(315)).toBe('Tây Bắc')
    })
  })
})
