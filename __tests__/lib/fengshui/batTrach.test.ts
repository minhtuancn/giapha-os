import { tinhCungPhi, getCungPhiInfo, tinhBatTrach } from '@/lib/fengshui/batTrach'

describe('batTrach', () => {
  describe('tinhCungPhi', () => {
    // Read off the printed tables of cung phi.
    it.each([
      [1984, 'nam', 'Đoài'], [1984, 'nữ', 'Cấn'], [1986, 'nam', 'Khôn'], [1986, 'nữ', 'Khảm'],
      [1990, 'nam', 'Khảm'], [1990, 'nữ', 'Cấn'], [1995, 'nam', 'Khôn'], [1995, 'nữ', 'Khảm'],
      [2000, 'nam', 'Ly'], [2000, 'nữ', 'Càn'],
    ] as const)('%i %s = %s', (year, gender, name) => expect(getCungPhiInfo(tinhCungPhi(year, gender)).ten).toBe(name))
    it('returns 1-9', () => {
      for (let y = 1950; y <= 2020; y++) {
        const cp = tinhCungPhi(y, 'nam')
        expect(cp).toBeGreaterThanOrEqual(1)
        expect(cp).toBeLessThanOrEqual(9)
      }
    })
  })

  describe('getCungPhiInfo', () => {
    it('Khảm(1)=Đông tứ mệnh', () => expect(getCungPhiInfo(1).nhom).toBe('Đông tứ mệnh'))
    it('Càn(6)=Tây tứ mệnh', () => expect(getCungPhiInfo(6).nhom).toBe('Tây tứ mệnh'))
  })

  describe('tinhBatTrach', () => {
    it('returns 4 tốt + 4 xấu', () => {
      const bt = tinhBatTrach(1990, 'nam')
      expect(bt.huongTot).toHaveLength(4)
      expect(bt.huongXau).toHaveLength(4)
    })
    it('gives a man of 1990 (Khảm) his eight directions', () => {
      const bt = tinhBatTrach(1990, 'nam')
      expect(Object.fromEntries([...bt.huongTot, ...bt.huongXau].map(({ sao, huong }) => [sao, huong]))).toEqual({
        'Sinh Khí': 'Đông Nam', 'Thiên Y': 'Đông', 'Diên Niên': 'Nam', 'Phục Vị': 'Bắc',
        'Tuyệt Mệnh': 'Tây Nam', 'Ngũ Quỷ': 'Đông Bắc', 'Lục Sát': 'Tây Bắc', 'Họa Hại': 'Tây',
      })
    })
    it('Sinh Khí is first good direction', () => {
      const bt = tinhBatTrach(1990, 'nam')
      expect(bt.huongTot[0].sao).toBe('Sinh Khí')
    })
    it('Tuyệt Mệnh is first bad direction', () => {
      const bt = tinhBatTrach(1990, 'nam')
      expect(bt.huongXau[0].sao).toBe('Tuyệt Mệnh')
    })
  })
})
