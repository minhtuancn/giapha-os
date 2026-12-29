import {
  dichCung, nguHanh, nguHanhNapAm, timTuVi, timCuc, timTrangSinh,
  sinhKhac, ngayThangNamCanChi, canChiNgay, khoangCachCung,
  timThienKhoi, timThienMa, timCoThan, timPhaToai, timTriet,
  timThienQuanThienPhuc, timLuuTru, timHoaLinh,
} from '@/lib/tuvi/amduong'

describe('amduong', () => {
  describe('dichCung', () => {
    it('moves forward one position', () => expect(dichCung(3, 1)).toBe(4))
    it('wraps around (12+1=1)', () => expect(dichCung(12, 1)).toBe(1))
    it('moves backward', () => expect(dichCung(3, -1)).toBe(2))
    it('handles multiple moves', () => expect(dichCung(3, 2, -1)).toBe(4))
    it('handles wrapping backward (1-1=12)', () => expect(dichCung(1, -1)).toBe(12))
    it('wraps multiple times (11+5)', () => expect(dichCung(11, 5)).toBe(4))
    it('handles large negative offset', () => expect(dichCung(11, -18)).toBe(5))
    it('accumulates to large negative', () => expect(dichCung(1, 5, -8)).toBe(10))
  })

  describe('nguHanh', () => {
    it('Kim has cuc=4', () => expect(nguHanh('Kim').cuc).toBe(4))
    it('Mộc has cuc=3', () => expect(nguHanh('M').cuc).toBe(3))
    it('Thủy has tenCuc', () => expect(nguHanh('Thủy').tenCuc).toContain('Thủy'))
    it('throws on invalid', () => expect(() => nguHanh('X')).toThrow())
    it('Kim id=1 and tenHanh=Kim', () => {
      const k = nguHanh('Kim')
      expect(k.id).toBe(1)
      expect(k.tenHanh).toBe('Kim')
    })
    it('Hỏa has cuc=6', () => expect(nguHanh('H').cuc).toBe(6))
    it('Thổ has cuc=5', () => expect(nguHanh('Thổ').cuc).toBe(5))
    it('short char K maps to Kim', () => expect(nguHanh('K').id).toBe(1))
  })

  describe('nguHanhNapAm', () => {
    it('returns a valid element for Giáp Tý (1,1)', () => {
      expect(['Kim', 'Mộc', 'Thủy', 'Hỏa', 'Thổ']).toContain(nguHanhNapAm(1, 1))
    })
    it('Giáp Tý is Kim', () => expect(nguHanhNapAm(1, 1)).toBe('Kim'))
    it('Bính Dần (3,3) is Hỏa', () => expect(nguHanhNapAm(3, 3)).toBe('Hỏa'))
    it('Mậu Thìn (5,5) is Mộc', () => expect(nguHanhNapAm(5, 5)).toBe('Mộc'))
    it('Canh Ngọ (7,7) is Thổ', () => expect(nguHanhNapAm(7, 7)).toBe('Thổ'))
    it('Nhâm Thân (9,9) is Kim', () => expect(nguHanhNapAm(9, 9)).toBe('Kim'))
    it('Ất Sửu (2,2) is Kim (same pair as Giáp Tý)', () => expect(nguHanhNapAm(2, 2)).toBe('Kim'))
    it('Đinh Mão (4,4) is Hỏa', () => expect(nguHanhNapAm(4, 4)).toBe('Hỏa'))
    it('Quý Hợi (10,12) is Thủy', () => expect(nguHanhNapAm(10, 12)).toBe('Thủy'))
  })

  describe('ngayThangNamCanChi', () => {
    it('returns valid range for canNam', () => {
      const cc = ngayThangNamCanChi(15, 6, 1990)
      expect(cc.canNam).toBeGreaterThanOrEqual(1)
      expect(cc.canNam).toBeLessThanOrEqual(10)
      expect(cc.chiNam).toBeGreaterThanOrEqual(1)
      expect(cc.chiNam).toBeLessThanOrEqual(12)
    })
    it('1990 has canNam=7 (Canh)', () => {
      const cc = ngayThangNamCanChi(1, 1, 1990)
      expect(cc.canNam).toBe(7)
    })
    it('1990 has chiNam=7 (Ngọ)', () => {
      const cc = ngayThangNamCanChi(1, 1, 1990)
      expect(cc.chiNam).toBe(7)
    })
    it('2000 has canNam=7 (Canh)', () => {
      const cc = ngayThangNamCanChi(1, 1, 2000)
      expect(cc.canNam).toBe(7)
    })
    it('2000 has chiNam=5 (Thìn)', () => expect(ngayThangNamCanChi(1, 1, 2000).chiNam).toBe(5))
  })

  describe('canChiNgay', () => {
    it('returns numbers in valid range', () => {
      const cc = canChiNgay(15, 6, 1990)
      expect(cc.canNgay).toBeGreaterThanOrEqual(1)
      expect(cc.canNgay).toBeLessThanOrEqual(10)
      expect(cc.chiNgay).toBeGreaterThanOrEqual(1)
      expect(cc.chiNgay).toBeLessThanOrEqual(12)
    })
    it('Jan 1, 2000 has specific canChi', () => {
      const cc = canChiNgay(1, 1, 2000)
      expect(cc.canNgay).toBeGreaterThanOrEqual(1)
      expect(cc.chiNgay).toBeGreaterThanOrEqual(1)
    })
  })

  describe('timTuVi', () => {
    it('returns position 1-12', () => {
      const pos = timTuVi(2, 15)
      expect(pos).toBeGreaterThanOrEqual(1)
      expect(pos).toBeLessThanOrEqual(12)
    })
    it('throws on invalid cuc', () => expect(() => timTuVi(7, 15)).toThrow())
    it('cuc=2, ngay=15 gives a valid position', () => expect(timTuVi(2, 15)).toBeGreaterThanOrEqual(1))
    it('cuc=4, ngay=5 gives result', () => expect(timTuVi(4, 5)).toBeGreaterThanOrEqual(1))
  })

  describe('timTrangSinh', () => {
    it('Hỏa lục → Dần (3)', () => expect(timTrangSinh(6)).toBe(3))
    it('Thủy nhị → Thân (9)', () => expect(timTrangSinh(2)).toBe(9))
    it('Kim tứ → Tỵ (6)', () => expect(timTrangSinh(4)).toBe(6))
    it('Mộc tam → Hợi (12)', () => expect(timTrangSinh(3)).toBe(12))
    it('Thổ ngũ → Thân (9)', () => expect(timTrangSinh(5)).toBe(9))
  })

  describe('timThienKhoi', () => {
    it('Giáp (1) → 2', () => expect(timThienKhoi(1)).toBe(2))
    it('Ất (2) → 1', () => expect(timThienKhoi(2)).toBe(1))
    it('Canh (7) → 7', () => expect(timThienKhoi(7)).toBe(7))
    it('throws for invalid input', () => expect(() => timThienKhoi(0)).toThrow())
  })

  describe('timThienMa', () => {
    it('Tý (1) → Dần (3)', () => expect(timThienMa(1)).toBe(3))
    it('Mão (4) → Tỵ (6)', () => expect(timThienMa(4)).toBe(6))
    it('Ngọ (7) → Thân (9)', () => expect(timThienMa(7)).toBe(9))
    it('Dậu (10) → Hợi (12)', () => expect(timThienMa(10)).toBe(12))
    it('Sửu (2) → Hợi (12)', () => expect(timThienMa(2)).toBe(12))
    it('Thìn (5) → Dần (3)', () => expect(timThienMa(5)).toBe(3))
  })

  describe('timTriet', () => {
    it('Giáp (1) → [9,10]', () => expect(timTriet(1)).toEqual([9, 10]))
    it('Ất (2) → [7,8]', () => expect(timTriet(2)).toEqual([7, 8]))
    it('Bính (3) → [5,6]', () => expect(timTriet(3)).toEqual([5, 6]))
    it('Đinh (4) → [3,4]', () => expect(timTriet(4)).toEqual([3, 4]))
    it('Mậu (5) → [1,2]', () => expect(timTriet(5)).toEqual([1, 2]))
    it('Kỷ (6) → [9,10]', () => expect(timTriet(6)).toEqual([9, 10]))
  })

  describe('sinhKhac', () => {
    it('same element returns 0', () => expect(sinhKhac(1, 1)).toBe(0))
    it('Kim khắc Mộc returns -1', () => expect(sinhKhac(1, 2)).toBe(-1))
    it('Kim sinh Thủy returns 1', () => expect(sinhKhac(1, 3)).toBe(1))
    it('Kim bị Hỏa khắc returns -1j', () => expect(sinhKhac(1, 4)).toBe('-1j'))
    it('Kim bị Thổ sinh returns 1j', () => expect(sinhKhac(1, 5)).toBe('1j'))
  })

  describe('khoangCachCung', () => {
    it('distance from 3 to 5 is 2', () => expect(khoangCachCung(3, 5)).toBe(2))
    it('distance from 5 to 3 is 2', () => expect(khoangCachCung(5, 3)).toBe(2))
    it('clockwise from 11 to 1 is 2', () => expect(khoangCachCung(11, 1, 1)).toBe(2))
    it('counter-clockwise from 1 to 11 is 2', () => expect(khoangCachCung(1, 11, -1)).toBe(2))
    it('same palace distance is 0', () => expect(khoangCachCung(5, 5)).toBe(0))
  })

  describe('timCuc', () => {
    it('returns a valid NguHanh', () => {
      expect(['Kim', 'Mộc', 'Thủy', 'Hỏa', 'Thổ']).toContain(timCuc(4, 1))
    })
  })

  describe('timCoThan', () => {
    it('Hợi Tý Sửu (12,1,2) → Dần (3)', () => {
      expect(timCoThan(12)).toBe(3)
      expect(timCoThan(1)).toBe(3)
      expect(timCoThan(2)).toBe(3)
    })
    it('Dần Mão Thìn (3,4,5) → Tỵ (6)', () => expect(timCoThan(3)).toBe(6))
    it('Tỵ Ngọ Mùi (6,7,8) → Thân (9)', () => expect(timCoThan(6)).toBe(9))
    it('Thân Dậu Tuất (9,10,11) → Hợi (12)', () => expect(timCoThan(9)).toBe(12))
  })

  describe('timPhaToai', () => {
    it('chi%3=0 (3,6,9,12) → 10', () => {
      expect(timPhaToai(3)).toBe(10)
      expect(timPhaToai(6)).toBe(10)
      expect(timPhaToai(9)).toBe(10)
    })
    it('chi%3=1 (1,4,7,10) → 6', () => {
      expect(timPhaToai(1)).toBe(6)
      expect(timPhaToai(4)).toBe(6)
    })
    it('chi%3=2 (2,5,8,11) → 2', () => {
      expect(timPhaToai(2)).toBe(2)
      expect(timPhaToai(5)).toBe(2)
      expect(timPhaToai(8)).toBe(2)
    })
  })

  describe('timThienQuanThienPhuc', () => {
    it('Giáp (1) → [8, 10]', () => {
      expect(timThienQuanThienPhuc(1)).toEqual([8, 10])
    })
    it('returns valid array for any can', () => {
      const [quan, phuc] = timThienQuanThienPhuc(3)
      expect(quan).toBeGreaterThanOrEqual(1)
      expect(phuc).toBeGreaterThanOrEqual(1)
    })
  })

  describe('timLuuTru', () => {
    it('Giáp (1) → [10, 6]', () => {
      expect(timLuuTru(1)).toEqual([10, 6])
    })
    it('returns valid values', () => {
      const [luu, tru] = timLuuTru(2)
      expect(luu).toBeGreaterThanOrEqual(1)
      expect(tru).toBeGreaterThanOrEqual(1)
    })
  })

  describe('timHoaLinh', () => {
    it.each([[1, 3, 11], [2, 4, 11], [3, 2, 4], [4, 10, 11], [7, 2, 4], [12, 10, 11]])('chi %i at the hour of Tý: Hỏa %i, Linh %i', (chi, hoa, linh) => {
      expect(timHoaLinh(chi, 1, 1, 1)).toEqual([hoa, linh])
    })
    it('go opposite ways with the hour', () => {
      expect(timHoaLinh(1, 3, 1, 1)).toEqual([5, 9])
      expect(timHoaLinh(1, 3, 1, -1)).toEqual([1, 1])
    })
    it('returns two positions in 1-12', () => {
      const [hoa, linh] = timHoaLinh(4, 4, 1, 1)
      expect(hoa).toBeGreaterThanOrEqual(1)
      expect(hoa).toBeLessThanOrEqual(12)
      expect(linh).toBeGreaterThanOrEqual(1)
      expect(linh).toBeLessThanOrEqual(12)
    })
  })
})
