import { tinhCungPhi, getCungPhiInfo, tinhBatTrach } from '@/lib/fengshui/batTrach'

describe('batTrach', () => {
  describe('tinhCungPhi', () => {
    it('Nam 1990 = Càn (6)', () => expect(tinhCungPhi(1990, 'nam')).toBe(6))
    it('Nữ 1990 = Khảm (1)', () => expect(tinhCungPhi(1990, 'nữ')).toBe(1))
    it('Nam 2000 = Cấn (8)', () => expect(tinhCungPhi(2000, 'nam')).toBe(8))
    it('Nữ 2000 = Khôn (2)', () => expect(tinhCungPhi(2000, 'nữ')).toBe(2))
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
