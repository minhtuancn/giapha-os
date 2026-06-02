import { THIEN_CAN, DIA_CHI } from '@/lib/tuvi/constants'

describe('constants', () => {
  it('has 10 Thien Can', () => expect(THIEN_CAN).toHaveLength(10))
  it('has 12 Dia Chi', () => expect(DIA_CHI).toHaveLength(12))
  it('first Thien Can is Giáp', () => expect(THIEN_CAN[0].tenCan).toBe('Giáp'))
  it('first Dia Chi is Tý', () => expect(DIA_CHI[0].tenChi).toBe('Tý'))
  it('Am Duong alternates correctly', () => {
    expect(THIEN_CAN[0].amDuong).toBe(1) // Giáp=Duong
    expect(THIEN_CAN[1].amDuong).toBe(-1) // Ất=Am
  })
  it('Dia Chi covers all 12 earthly branches', () => {
    const names = DIA_CHI.map(d => d.tenChi)
    expect(names).toEqual(['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'])
  })
})
