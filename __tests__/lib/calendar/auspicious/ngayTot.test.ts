import { tinhTruc, danhGiaNgay, getTrucList } from '@/lib/calendar/auspicious/ngayTot'

describe('ngayTot', () => {
  describe('tinhTruc', () => {
    it('returns a valid Truc name', () => {
      const truc = tinhTruc(15, 6, 2026)
      expect(getTrucList()).toContain(truc)
    })

    it('returns consistent results for same date', () => {
      const t1 = tinhTruc(1, 1, 2026)
      const t2 = tinhTruc(1, 1, 2026)
      expect(t1).toBe(t2)
    })

    it('is Kiến when the day and the solar month share a branch', () => {
      // 28/12/2026 is Bính Tý, in the Tý month
      expect(tinhTruc(28, 12, 2026)).toBe('Kiến')
    })

    it('different dates give different Truc', () => {
      const t1 = tinhTruc(1, 1, 2026)
      const t2 = tinhTruc(2, 1, 2026)
      expect(t1).not.toBe(t2)
    })
  })

  describe('danhGiaNgay', () => {
    it('returns evaluation for all events', () => {
      const dg = danhGiaNgay(15, 6, 2026)
      expect(Object.keys(dg).length).toBeGreaterThanOrEqual(5)
    })

    it('each event has score 2 or 5', () => {
      const dg = danhGiaNgay(15, 6, 2026)
      Object.values(dg).forEach(v => {
        expect([2, 5]).toContain(v.diem)
      })
    })

    it('at least something is rated 5', () => {
      const dg = danhGiaNgay(15, 6, 2026)
      const hasGood = Object.values(dg).some(v => v.diem === 5)
      expect(hasGood).toBe(true)
    })
  })
})
